import { Injectable } from '@nestjs/common';
import { TenantStatus, UserStatus } from '@prisma/client';
import { ERROR_CODE, MESSAGES, PERMISSION } from '@common/constants';
import type { AccessScope, RequestUser } from '@common/types/request-user.types';
import { AppException } from '@common/utils/app.exception';
import { AUDIT_ACTION, AUDIT_ENTITY } from '@modules/audit/audit.constants';
import { AuditService } from '@modules/audit/audit.service';
import type { AuditAction } from '@modules/audit/audit.types';
import { AuthService } from '@modules/auth/auth.service';
import type { LoginResult } from '@modules/auth/auth.types';
import { SessionService } from '@modules/auth/session.service';
import { RolesService } from '@modules/roles/roles.service';
import { WorkspaceRepository } from './workspace.repository';
import type { AccountList, AccountRow, LinkAccountDto, SwitchAccountDto } from './workspace.types';
import { toAccountSummary, toLinkedAccount } from './workspace.util';

/** Linked dealership logins: one-way, from the login that signed in on the device (the origin). */
@Injectable()
export class AccountsService {
  constructor(
    private readonly workspaceRepository: WorkspaceRepository,
    private readonly authService: AuthService,
    private readonly sessionService: SessionService,
    private readonly rolesService: RolesService,
    private readonly auditService: AuditService,
  ) {}

  async list(user: RequestUser): Promise<AccountList> {
    const origin = await this.originOf(user);
    const [membership] = origin.memberships;
    const summary = membership ? toAccountSummary(origin, membership) : null;
    if (!summary) {
      throw new AppException(ERROR_CODE.FORBIDDEN);
    }
    const links = await this.workspaceRepository.listLinks(origin.id);
    return { origin: summary, links: links.flatMap(toLinkedAccount) };
  }

  /** Checks the other login, saves the link with its credential version and works in it. */
  async link(user: RequestUser, dto: LinkAccountDto): Promise<LoginResult> {
    const origin = await this.originOf(user);
    const linkedUserId = await this.authService.verifyLogin(dto);
    if (linkedUserId === origin.id) {
      throw new AppException(ERROR_CODE.VALIDATION_FAILED, MESSAGES.DETAIL.OWN_LOGIN);
    }
    const linked = await this.workspaceRepository.findAccount(linkedUserId);
    const membership = linked?.memberships.find(
      ({ tenant }) => tenant?.status === TenantStatus.ACTIVE,
    );
    if (linked?.status !== UserStatus.ACTIVE || !membership?.dealerId) {
      throw new AppException(ERROR_CODE.TENANT_SUSPENDED);
    }
    const existed = await this.workspaceRepository.saveLink({
      ownerUserId: origin.id,
      linkedUserId,
      linkedDealerId: membership.dealerId,
      credentialVersion: linked.credentialVersion,
    });
    const scope = await this.sessionService.linkedScope(origin.id, linkedUserId);
    await this.audit(existed ? AUDIT_ACTION.LINK_REAUTH : AUDIT_ACTION.LINK_ADD, scope, linked);
    return this.sessionService.rescope(user, scope);
  }

  /** userId is a linked user, or the origin to go back to the own dealership. */
  async switch(user: RequestUser, { userId }: SwitchAccountDto): Promise<LoginResult> {
    const origin = await this.originOf(user);
    const isBack = userId === origin.id;
    const scope = isBack
      ? await this.sessionService.homeScope(origin.id)
      : await this.sessionService.linkedScope(origin.id, userId);
    const target = isBack ? origin : await this.workspaceRepository.findAccount(userId);
    if (target) {
      await this.audit(AUDIT_ACTION.ACCOUNT_SWITCH, scope, target);
    }
    return this.sessionService.rescope(user, scope);
  }

  /** The login of the device. It needs dealership.manage in its own dealership; a super admin has no links. */
  private async originOf({ type, userId, originUserId }: RequestUser): Promise<AccountRow> {
    const origin =
      type === 'tenant' ? await this.workspaceRepository.findAccount(originUserId ?? userId) : null;
    const [membership] = origin?.memberships ?? [];
    const canManage =
      membership !== undefined &&
      (await this.rolesService.hasPermission(membership.roleId, PERMISSION.DEALERSHIP_MANAGE));
    if (!origin || !canManage) {
      throw new AppException(ERROR_CODE.FORBIDDEN);
    }
    return origin;
  }

  /** Written to the dealership that was entered, with the origin as the person. */
  private audit(action: AuditAction, { dealerId }: AccessScope, target: AccountRow): Promise<void> {
    return this.auditService.record({
      action,
      entity: AUDIT_ENTITY.LINKED_ACCOUNT,
      entityId: target.id,
      dealerId,
      after: { email: target.email },
    });
  }
}
