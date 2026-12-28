import { Injectable } from '@nestjs/common';
import { ERROR_CODE, MESSAGES } from '@common/constants';
import { AppException } from '@common/utils/app.exception';
import { hashPassword } from '@common/utils/password.util';
import { hashToken } from '@common/utils/token.util';
import { AUDIT_ACTION, AUDIT_ENTITY } from '@modules/audit/audit.constants';
import { AuditService } from '@modules/audit/audit.service';
import { InvitationsRepository } from './invitations.repository';
import type { AcceptInviteDto, InviteInfo, OpenInvite } from './invitations.types';

@Injectable()
export class InvitationsService {
  constructor(
    private readonly invitationsRepository: InvitationsRepository,
    private readonly auditService: AuditService,
  ) {}

  async get(token: string): Promise<InviteInfo> {
    const { membership } = await this.findOpen(token);
    const { user, tenant, role } = membership;
    return {
      tenantName: tenant?.name ?? null,
      // The owner invite greets the contact the super admin typed; a team invite greets the member
      name: (role.isLocked && tenant?.ownerName) || user.name,
      email: user.email,
      hasAccount: user.passwordHash !== null,
    };
  }

  /** Does not log in: the page sends the person to the login form. */
  async accept({ token, password, confirmPassword }: AcceptInviteDto): Promise<void> {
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
  }

  private async findOpen(token: string): Promise<OpenInvite> {
    const invite = await this.invitationsRepository.findOpen(hashToken(token));
    if (!invite) {
      throw new AppException(ERROR_CODE.LINK_EXPIRED);
    }
    return invite;
  }
}
