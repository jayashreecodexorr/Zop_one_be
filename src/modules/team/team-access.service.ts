import { Injectable } from '@nestjs/common';
import { MembershipStatus, SessionEndReason } from '@prisma/client';
import { ERROR_CODE, MESSAGES } from '@common/constants';
import { AppException } from '@common/utils/app.exception';
import { TenantContext } from '@middleware/tenant-context';
import { AUDIT_ACTION } from '@modules/audit/audit.constants';
import { LiveSessionService } from '@modules/auth/live-session.service';
import { replaceMember } from './team.util';
import { TeamRepository } from './team.repository';
import { TeamService } from './team.service';
import type {
  DisableMemberDto,
  ReassignLeadsDto,
  ReassignResult,
  TeamMemberItem,
} from './team.types';

const refuse = (detail: string) => new AppException(ERROR_CODE.INVALID_STATE, detail);

/** Turning members off and on, and moving their open leads. Disabled, never deleted. */
@Injectable()
export class TeamAccessService {
  constructor(
    private readonly teamService: TeamService,
    private readonly teamRepository: TeamRepository,
    private readonly liveSessionService: LiveSessionService,
    private readonly context: TenantContext,
  ) {}

  /** Not yourself, nor the full-access role. Sign-in stops at once; leads and activity stay. */
  async disable(userId: string, { reassignToId }: DisableMemberDto): Promise<TeamMemberItem> {
    const member = await this.teamService.get(userId);
    if (userId === this.context.user.userId) {
      throw refuse(MESSAGES.DETAIL.SELF_DISABLE);
    }
    if (member.role.isLocked) {
      throw refuse(MESSAGES.DETAIL.MEMBER_LOCKED);
    }
    if (member.status === MembershipStatus.INACTIVE) {
      throw refuse(MESSAGES.DETAIL.ALREADY_DISABLED);
    }
    if (reassignToId) {
      await this.reassign(userId, { toUserId: reassignToId });
    }
    const row = await this.teamRepository.setStatus(member.id, MembershipStatus.INACTIVE);
    const { dealerId } = this.context;
    await this.liveSessionService.endSessions(dealerId, userId, SessionEndReason.disabled);
    await this.teamService.audit(AUDIT_ACTION.STATUS, row, { status: row.status });
    return this.teamService.item(row);
  }

  /** Back to active, or invited when the invite was never accepted. */
  async enable(userId: string): Promise<TeamMemberItem> {
    const member = await this.teamService.get(userId);
    if (member.status !== MembershipStatus.INACTIVE) {
      throw refuse(MESSAGES.DETAIL.NOT_DISABLED);
    }
    const next = member.invitations.length ? MembershipStatus.INVITED : MembershipStatus.ACTIVE;
    const row = await this.teamRepository.setStatus(member.id, next);
    await this.teamService.audit(AUDIT_ACTION.STATUS, row, { status: next });
    return this.teamService.item(row);
  }

  /** The open leads the member works on go to another active member; the rest of the team stays. */
  async reassign(userId: string, { toUserId }: ReassignLeadsDto): Promise<ReassignResult> {
    const member = await this.teamService.get(userId);
    const target = toUserId === userId ? null : await this.teamRepository.findMember(toUserId);
    if (target?.status !== MembershipStatus.ACTIVE) {
      throw new AppException(ERROR_CODE.VALIDATION_FAILED, MESSAGES.DETAIL.REASSIGN_TARGET);
    }
    const leads = await this.teamRepository.openLeadsOf(userId);
    if (leads.length) {
      const { originUserId, userId: actorId } = this.context.user;
      await this.teamRepository.moveLeads(
        replaceMember(leads, userId, toUserId),
        originUserId ?? actorId,
      );
    }
    await this.teamService.audit(AUDIT_ACTION.REASSIGN, member, { toUserId, moved: leads.length });
    return { moved: leads.length };
  }
}
