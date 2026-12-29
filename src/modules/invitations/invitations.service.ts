import { Injectable } from '@nestjs/common';
import { ERROR_CODE, MESSAGES } from '@common/constants';
import { AppException } from '@common/utils/app.exception';
import { hashPassword } from '@common/utils/password.util';
import { hashToken } from '@common/utils/token.util';
import { AUDIT_ACTION, AUDIT_ENTITY } from '@modules/audit/audit.constants';
import { AuditService } from '@modules/audit/audit.service';
import type { ClientInfo, TokenPair } from '@modules/auth/auth.types';
import { SessionService } from '@modules/auth/session.service';
import { InvitationsRepository } from './invitations.repository';
import type { AcceptInviteDto, InviteInfo, OpenInvite } from './invitations.types';

@Injectable()
export class InvitationsService {
  constructor(
    private readonly invitationsRepository: InvitationsRepository,
    private readonly auditService: AuditService,
    private readonly sessionService: SessionService,
  ) {}

  async get(token: string): Promise<InviteInfo> {
    const { membership } = await this.findOpen(token);
    const { user, tenant } = membership;
    return {
      tenantName: tenant?.name ?? null,
      name: this.greetingName(membership),
      email: user.email,
      hasAccount: user.passwordHash !== null,
    };
  }

  /** The link was sent only to the invited email, so opening it proves the email and accepting logs in. */
  async accept(
    { token, password, confirmPassword }: AcceptInviteDto,
    client: ClientInfo,
  ): Promise<TokenPair> {
    const { membership } = await this.findOpen(token);
    let passwordHash: string | null = null;
    if (membership.user.passwordHash === null) {
      if (!password) {
        throw new AppException(ERROR_CODE.VALIDATION_FAILED, MESSAGES.DETAIL.PASSWORD_REQUIRED);
      }
      if (password !== confirmPassword) {
        throw new AppException(ERROR_CODE.VALIDATION_FAILED, MESSAGES.DETAIL.PASSWORDS_DIFFER);
      }
      passwordHash = await hashPassword(password);
    }
    await this.invitationsRepository.accept(hashToken(token), membership, passwordHash);
    await this.auditService.record({
      action: AUDIT_ACTION.ACCEPT_INVITE,
      entity: AUDIT_ENTITY.MEMBERSHIP,
      entityId: membership.id,
      dealerId: membership.dealerId,
      actorId: membership.userId,
    });
    return this.sessionService.start(membership.userId, client, membership.dealerId);
  }

  /** The owner invite greets the contact the super admin typed; a team invite greets the member. */
  private greetingName({ role, tenant, user }: OpenInvite['membership']): string {
    return (role.isLocked && tenant?.ownerName) || user.name;
  }

  private async findOpen(token: string): Promise<OpenInvite> {
    const invite = await this.invitationsRepository.findOpen(hashToken(token));
    if (!invite) {
      const isUsed = await this.invitationsRepository.isUsed(hashToken(token));
      throw new AppException(isUsed ? ERROR_CODE.INVITE_USED : ERROR_CODE.LINK_EXPIRED);
    }
    return invite;
  }
}
