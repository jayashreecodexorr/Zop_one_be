import { Injectable } from '@nestjs/common';
import { RoleLevel, TenantStatus } from '@prisma/client';
import { ERROR_CODE, MESSAGES } from '@common/constants';
import type { PaginatedList } from '@common/types/pagination.types';
import { AppException } from '@common/utils/app.exception';
import { toPaginatedList } from '@common/utils/pagination.util';
import { AUDIT_ACTION, AUDIT_ENTITY } from '@modules/audit/audit.constants';
import { AuditService } from '@modules/audit/audit.service';
import type { AuditAction } from '@modules/audit/audit.types';
import type { NewInvite } from '@modules/invitations/invitations.types';
import { createInvite } from '@modules/invitations/invitations.util';
import { MailService } from '@modules/mail/mail.service';
import { RolesService } from '@modules/roles/roles.service';
import { TenantsRepository } from './tenants.repository';
import type {
  ListTenantsDto,
  SavedTenant,
  TenantDto,
  TenantItem,
  TenantState,
} from './tenants.types';
import { toTenantItem } from './tenants.util';

@Injectable()
export class TenantsService {
  constructor(
    private readonly tenantsRepository: TenantsRepository,
    private readonly rolesService: RolesService,
    private readonly mailService: MailService,
    private readonly auditService: AuditService,
  ) {}

  async list({ page, limit, ...filters }: ListTenantsDto): Promise<PaginatedList<TenantItem>> {
    const [rows, total] = await this.tenantsRepository.list(filters, { page, limit });
    return toPaginatedList(rows.map(toTenantItem), total, { page, limit });
  }

  async get(id: string): Promise<TenantItem> {
    const tenant = await this.tenantsRepository.findItem(id);
    if (!tenant) {
      throw new AppException(ERROR_CODE.NOT_FOUND);
    }
    return toTenantItem(tenant);
  }

  /** The dealership is saved even when the email fails; the invite can be sent again. */
  async create(dto: TenantDto): Promise<SavedTenant<boolean>> {
    await this.assertNameFree(dto.name);
    await this.assertLoginFree(dto.owner.email);
    const ownerRole = await this.rolesService.getLockedRole(RoleLevel.TENANT);
    const invite = createInvite();
    const tenant = await this.tenantsRepository.create(dto, ownerRole.id, invite);
    await this.audit(AUDIT_ACTION.CREATE, tenant.id, { name: tenant.name, email: tenant.email });
    const emailSent = await this.sendInvite(tenant, invite);
    return { tenant: toTenantItem(tenant), emailSent };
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

  async setStatus(id: string, status: TenantStatus): Promise<TenantItem> {
    const state = await this.getState(id);
    if (state.status === TenantStatus.INVITED) {
      throw new AppException(ERROR_CODE.INVALID_STATE, MESSAGES.DETAIL.INVITE_PENDING);
    }
    const tenant = await this.tenantsRepository.setStatus(state.id, status);
    await this.audit(AUDIT_ACTION.STATUS, state.id, { status }, { status: state.status });
    return toTenantItem(tenant);
  }

  async remove(id: string): Promise<void> {
    const state = await this.getState(id);
    await this.tenantsRepository.softDelete(state.id);
    await this.audit(AUDIT_ACTION.DELETE, state.id, undefined, { name: state.name });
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

  private audit(
    action: AuditAction,
    dealerId: string,
    after?: object,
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
