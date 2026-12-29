import { Injectable } from '@nestjs/common';
import { RoleLevel, TenantStatus } from '@prisma/client';
import { ERROR_CODE, MESSAGES } from '@common/constants';
import type { PaginatedList } from '@common/types/pagination.types';
import { AppException } from '@common/utils/app.exception';
import { hashPassword } from '@common/utils/password.util';
import { toPaginatedList } from '@common/utils/pagination.util';
import { APP_CONFIG } from '@config/app.config';
import { AUDIT_ACTION, AUDIT_ENTITY } from '@modules/audit/audit.constants';
import { AuditService } from '@modules/audit/audit.service';
import type { AuditAction } from '@modules/audit/audit.types';
import type { NewInvite } from '@modules/invitations/invitations.types';
import { createInvite } from '@modules/invitations/invitations.util';
import { MailService } from '@modules/mail/mail.service';
import { RolesService } from '@modules/roles/roles.service';
import { TenantEraserService } from './tenant-eraser.service';
import { TENANT_ACTION } from './tenants.constants';
import { TenantsRepository } from './tenants.repository';
import type {
  CreatedTenant,
  CreateTenantDto,
  ListTenantsDto,
  SavedTenant,
  TenantDto,
  TenantItem,
  TenantRow,
  TenantState,
  TenantStats,
  TenantStatusAction,
} from './tenants.types';
import { toTenantItem } from './tenants.util';

@Injectable()
export class TenantsService {
  constructor(
    private readonly tenantsRepository: TenantsRepository,
    private readonly tenantEraser: TenantEraserService,
    private readonly rolesService: RolesService,
    private readonly mailService: MailService,
    private readonly auditService: AuditService,
  ) {}

  async list({ page, limit, ...filters }: ListTenantsDto): Promise<PaginatedList<TenantItem>> {
    const [rows, total] = await this.tenantsRepository.list(filters, { page, limit });
    return toPaginatedList(rows.map(toTenantItem), total, { page, limit });
  }

  async stats(): Promise<TenantStats> {
    const counts = await this.tenantsRepository.countByStatus();
    const active = counts.get(TenantStatus.ACTIVE) ?? 0;
    const invited = counts.get(TenantStatus.INVITED) ?? 0;
    const suspended = counts.get(TenantStatus.SUSPENDED) ?? 0;
    return { total: active + invited + suspended, active, invited, suspended };
  }

  async get(id: string): Promise<TenantItem> {
    const tenant = await this.tenantsRepository.findItem(id);
    if (!tenant) {
      throw new AppException(ERROR_CODE.NOT_FOUND);
    }
    return toTenantItem(tenant);
  }

  /** The dealership is saved even when the email fails; the invite can be sent again. */
  async create({ sendInvite, ...dto }: CreateTenantDto): Promise<CreatedTenant> {
    const initialPassword = sendInvite ? null : this.getOwnerPassword();
    await this.assertNameFree(dto.name);
    await this.assertLoginFree(dto.owner.email);
    const ownerRole = await this.rolesService.getLockedRole(RoleLevel.TENANT);
    if (initialPassword) {
      const passwordHash = await hashPassword(initialPassword);
      const tenant = await this.tenantsRepository.createActive(dto, ownerRole.id, passwordHash);
      await this.auditCreate(tenant);
      return { tenant: toTenantItem(tenant), emailSent: null, initialPassword };
    }
    const invite = createInvite();
    const tenant = await this.tenantsRepository.create(dto, ownerRole.id, invite);
    await this.auditCreate(tenant);
    const emailSent = await this.sendInvite(tenant, invite);
    return { tenant: toTenantItem(tenant), emailSent, initialPassword };
  }

  /** A new owner email of a dealership that is still invited sends the invite to that email. */
  async update(id: string, dto: TenantDto): Promise<SavedTenant<boolean | null>> {
    const state = await this.getState(id);
    await this.assertNameFree(dto.name, state.id);
    const [owner] = state.memberships;
    const isNewOwner =
      state.status === TenantStatus.INVITED && owner && dto.owner.email !== state.email;
    if (isNewOwner) {
      await this.assertLoginFree(dto.owner.email);
    }
    const invite = isNewOwner ? createInvite() : null;
    const ownerChange = owner && invite ? { membershipId: owner.id, invite } : null;
    const target = { id: state.id, locationId: state.locations[0]?.id };
    const tenant = await this.tenantsRepository.update(target, dto, ownerChange);
    await this.audit(AUDIT_ACTION.UPDATE, state.id, { name: tenant.name, email: tenant.email });
    const emailSent = invite ? await this.sendInvite(tenant, invite) : null;
    return { tenant: toTenantItem(tenant), emailSent };
  }

  async setStatus(id: string, action: TenantStatusAction): Promise<TenantItem> {
    const state = await this.getState(id);
    if (state.status === TenantStatus.INVITED) {
      throw new AppException(ERROR_CODE.INVALID_STATE, MESSAGES.DETAIL.INVITE_PENDING);
    }
    const status = action === TENANT_ACTION.ACTIVATE ? TenantStatus.ACTIVE : TenantStatus.SUSPENDED;
    const tenant = await this.tenantsRepository.setStatus(state.id, status);
    await this.audit(AUDIT_ACTION.STATUS, state.id, { status }, { status: state.status });
    return toTenantItem(tenant);
  }

  /** For good, with everything that belongs to it. An active dealership is deactivated first. */
  async remove(id: string): Promise<void> {
    const { name, email } = await this.getState(id);
    if (!(await this.tenantEraser.erase(id))) {
      throw new AppException(ERROR_CODE.INVALID_STATE, MESSAGES.DETAIL.DEACTIVATE_FIRST);
    }
    // Without dealerId: the row it would point to is gone
    await this.auditService.record({
      action: AUDIT_ACTION.DELETE,
      entity: AUDIT_ENTITY.TENANT,
      entityId: id,
      before: { name, email },
    });
  }

  async resendInvite(id: string): Promise<boolean> {
    const state = await this.getState(id);
    const [owner] = state.memberships;
    if (state.status !== TenantStatus.INVITED || !owner) {
      throw new AppException(ERROR_CODE.INVALID_STATE, MESSAGES.DETAIL.INVITE_DONE);
    }
    const invite = createInvite();
    await this.tenantsRepository.replaceInvite(owner.id, invite);
    await this.audit(AUDIT_ACTION.INVITE, state.id, { email: state.email });
    return this.sendInvite(state, invite);
  }

  private getOwnerPassword(): string {
    const { ownerPassword } = APP_CONFIG;
    if (!ownerPassword) {
      throw new AppException(ERROR_CODE.INVALID_STATE, MESSAGES.DETAIL.OWNER_PASSWORD_OFF);
    }
    return ownerPassword;
  }

  private async getState(id: string): Promise<TenantState> {
    const state = await this.tenantsRepository.findState(id);
    if (!state) {
      throw new AppException(ERROR_CODE.NOT_FOUND);
    }
    return state;
  }

  private async assertNameFree(name: string, ownId?: string): Promise<void> {
    const usedBy = await this.tenantsRepository.findIdByName(name);
    if (usedBy && usedBy !== ownId) {
      throw new AppException(ERROR_CODE.ALREADY_EXISTS, MESSAGES.DETAIL.TENANT_NAME_USED);
    }
  }

  /** One login works in one dealership; other dealerships are reached through linked accounts. */
  private async assertLoginFree(email: string): Promise<void> {
    if (await this.tenantsRepository.isLoginUsed(email)) {
      throw new AppException(ERROR_CODE.ALREADY_EXISTS, MESSAGES.DETAIL.OWNER_EMAIL_USED);
    }
  }

  private sendInvite(
    { name, ownerName, email }: Pick<TenantState, 'name' | 'ownerName' | 'email'>,
    { token }: NewInvite,
  ): Promise<boolean> {
    return this.mailService.sendInvite({ to: email, name: ownerName, tenantName: name, token });
  }

  private auditCreate({ id, name, email }: TenantRow): Promise<void> {
    return this.audit(AUDIT_ACTION.CREATE, id, { name, email });
  }

  private audit(
    action: AuditAction,
    dealerId: string,
    after: object,
    before?: object,
  ): Promise<void> {
    return this.auditService.record({
      action,
      entity: AUDIT_ENTITY.TENANT,
      entityId: dealerId,
      dealerId,
      after,
      before,
    });
  }
}
