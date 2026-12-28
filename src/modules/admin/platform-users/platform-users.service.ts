import { Injectable } from '@nestjs/common';
import { MembershipStatus, RoleLevel } from '@prisma/client';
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
import { PlatformUsersRepository } from './platform-users.repository';
import type {
  CreatedPlatformUser,
  CreatePlatformUserDto,
  ListPlatformUsersDto,
  PlatformMember,
  PlatformUser,
} from './platform-users.types';

const toPlatformUser = ({ status, createdAt, user }: PlatformMember): PlatformUser => ({
  id: user.id,
  name: user.name,
  email: user.email,
  status,
  lastLoginAt: user.lastLoginAt,
  createdAt,
});

@Injectable()
export class PlatformUsersService {
  constructor(
    private readonly platformUsersRepository: PlatformUsersRepository,
    private readonly rolesService: RolesService,
    private readonly mailService: MailService,
    private readonly auditService: AuditService,
  ) {}

  async list({ search, page, limit }: ListPlatformUsersDto): Promise<PaginatedList<PlatformUser>> {
    const [members, total] = await this.platformUsersRepository.list(search, { page, limit });
    return toPaginatedList(members.map(toPlatformUser), total, { page, limit });
  }

  async create(dto: CreatePlatformUserDto): Promise<CreatedPlatformUser> {
    const role = await this.rolesService.getLockedRole(RoleLevel.PLATFORM);
    const invite = createInvite();
    const member = await this.platformUsersRepository.create(dto, role.id, invite);
    if (!member) {
      throw new AppException(ERROR_CODE.ALREADY_EXISTS, MESSAGES.DETAIL.PLATFORM_USER_EXISTS);
    }
    await this.audit(AUDIT_ACTION.CREATE, member, { email: member.user.email });
    return { user: toPlatformUser(member), emailSent: await this.sendInvite(member, invite) };
  }

  /** Someone who never accepted the invite goes back to INVITED, not ACTIVE. */
  async setStatus(
    actorId: string,
    userId: string,
    status: MembershipStatus,
  ): Promise<PlatformUser> {
    const member = await this.getMember(userId);
    if (status === MembershipStatus.INACTIVE) {
      await this.assertCanDeactivate(actorId, member);
    }
    const hasPassword = member.user.passwordHash !== null;
    const next =
      status === MembershipStatus.ACTIVE && !hasPassword ? MembershipStatus.INVITED : status;
    const closeInvites =
      member.status === MembershipStatus.INVITED && next === MembershipStatus.INACTIVE;
    const updated = await this.platformUsersRepository.setStatus(member.id, next, closeInvites);
    await this.audit(AUDIT_ACTION.STATUS, member, { status: next }, { status: member.status });
    return toPlatformUser(updated);
  }

  async resendInvite(userId: string): Promise<boolean> {
    const member = await this.getMember(userId);
    if (member.status !== MembershipStatus.INVITED) {
      throw new AppException(ERROR_CODE.INVALID_STATE, MESSAGES.DETAIL.ONLY_INVITED);
    }
    const invite = createInvite();
    await this.platformUsersRepository.replaceInvite(member.id, invite);
    await this.audit(AUDIT_ACTION.INVITE, member, { email: member.user.email });
    return this.sendInvite(member, invite);
  }

  private async getMember(userId: string): Promise<PlatformMember> {
    const member = await this.platformUsersRepository.findByUser(userId);
    if (!member) {
      throw new AppException(ERROR_CODE.NOT_FOUND);
    }
    return member;
  }

  private async assertCanDeactivate(actorId: string, member: PlatformMember): Promise<void> {
    if (member.user.id === actorId) {
      throw new AppException(ERROR_CODE.INVALID_STATE, MESSAGES.DETAIL.SELF_DEACTIVATE);
    }
    const isLast =
      member.status === MembershipStatus.ACTIVE &&
      (await this.platformUsersRepository.countActive()) <= 1;
    if (isLast) {
      throw new AppException(ERROR_CODE.INVALID_STATE, MESSAGES.DETAIL.LAST_SUPER_ADMIN);
    }
  }

  private sendInvite({ user }: PlatformMember, { token }: NewInvite): Promise<boolean> {
    return this.mailService.sendInvite({
      to: user.email,
      name: user.name,
      tenantName: null,
      token,
    });
  }

  private audit(
    action: AuditAction,
    { user }: PlatformMember,
    after: object,
    before?: object,
  ): Promise<void> {
    return this.auditService.record({
      action,
      entity: AUDIT_ENTITY.PLATFORM_USER,
      entityId: user.id,
      after,
      before,
    });
  }
}
