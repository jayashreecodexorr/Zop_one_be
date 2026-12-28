import { Injectable } from '@nestjs/common';
import { MembershipStatus, SessionEndReason } from '@prisma/client';
import { ERROR_CODE, MESSAGES } from '@common/constants';
import { ApiResult } from '@common/types/api.types';
import { AppException } from '@common/utils/app.exception';
import { TenantContext } from '@middleware/tenant-context';
import { AUDIT_ACTION, AUDIT_ENTITY } from '@modules/audit/audit.constants';
import { AuditService } from '@modules/audit/audit.service';
import type { AuditAction } from '@modules/audit/audit.types';
import { LiveSessionService } from '@modules/auth/live-session.service';
import { createInvite } from '@modules/invitations/invitations.util';
import { MailService } from '@modules/mail/mail.service';
import { SettingsRolesService } from '@modules/roles/settings-roles.service';
import { TeamRepository } from './team.repository';
import type {
  InviteMemberDto,
  MemberRow,
  RoleOption,
  TeamList,
  TeamMemberItem,
  UpdateMemberDto,
} from './team.types';
import { toTeamMember } from './team.util';
import { TeamsRepository } from './teams.repository';

const refuse = (detail: string) => new AppException(ERROR_CODE.INVALID_STATE, detail);
const invalid = (detail: string) => new AppException(ERROR_CODE.VALIDATION_FAILED, detail);

/** My team members: invite, role and teams, invite links. Disable, enable and leads: TeamAccessService. */
@Injectable()
export class TeamService {
  constructor(
    private readonly teamRepository: TeamRepository,
    private readonly teamsRepository: TeamsRepository,
    private readonly settingsRolesService: SettingsRolesService,
    private readonly liveSessionService: LiveSessionService,
    private readonly mailService: MailService,
    private readonly auditService: AuditService,
    private readonly context: TenantContext,
  ) {}

  async list(): Promise<TeamList> {
    const [rows, counts, roles, teams] = await Promise.all([
      this.teamRepository.listMembers(),
      this.teamRepository.openLeadCounts(),
      this.roleOptions(),
      this.teamsRepository.list(),
    ]);
    const members = rows.map((row) => toTeamMember(row, counts.get(row.user.id) ?? 0));
    return { members, roles, teams };
  }

  async invite(dto: InviteMemberDto): Promise<ApiResult<TeamMemberItem>> {
    await this.assertRole(dto.roleId);
    await this.assertTeams(dto.teamIds);
    const invite = createInvite();
    const row = await this.teamRepository.createMember({ dto, invite: invite.data });
    if (!row) {
      throw new AppException(ERROR_CODE.ALREADY_EXISTS, MESSAGES.DETAIL.MEMBER_EXISTS);
    }
    await this.audit(AUDIT_ACTION.INVITE, row, { email: row.user.email });
    const isSent = await this.sendInvite(row, invite.token);
    const message = isSent ? MESSAGES.SUCCESS.INVITE_SENT : MESSAGES.SUCCESS.INVITE_NOT_SENT;
    return new ApiResult(toTeamMember(row, 0), message);
  }

  /** Another role signs the member out on every device; the full-access role stays where it is. */
  async update(userId: string, { roleId, teamIds }: UpdateMemberDto): Promise<TeamMemberItem> {
    const member = await this.get(userId);
    const isNewRole = roleId !== undefined && roleId !== member.roleId;
    if (isNewRole && member.role.isLocked) {
      throw refuse(MESSAGES.DETAIL.MEMBER_LOCKED);
    }
    if (isNewRole) {
      await this.assertRole(roleId);
    }
    if (teamIds) {
      await this.assertTeams(teamIds);
    }
    const row = await this.teamRepository.update(
      member.id,
      isNewRole ? roleId : undefined,
      teamIds,
    );
    if (isNewRole && userId !== this.context.user.userId) {
      const { dealerId } = this.context;
      await this.liveSessionService.endSessions(dealerId, userId, SessionEndReason.role_changed);
    }
    await this.audit(AUDIT_ACTION.UPDATE, row, { roleId: row.roleId, teamIds: teamIds ?? null });
    return this.item(row);
  }

  async resend(userId: string): Promise<ApiResult<TeamMemberItem>> {
    const member = await this.get(userId);
    if (member.status !== MembershipStatus.INVITED) {
      throw refuse(MESSAGES.DETAIL.MEMBER_JOINED);
    }
    const invite = createInvite();
    const row = await this.teamRepository.replaceInvite(member.id, invite);
    await this.audit(AUDIT_ACTION.INVITE, row, { email: row.user.email });
    const isSent = await this.sendInvite(row, invite.token);
    const message = isSent ? MESSAGES.SUCCESS.INVITE_RESENT : MESSAGES.SUCCESS.INVITE_NOT_SENT;
    return new ApiResult(await this.item(row), message);
  }

  /** The person loses this dealership; the user stays when they have a login or another dealership. */
  async cancelInvite(userId: string): Promise<null> {
    const member = await this.get(userId);
    if (member.status !== MembershipStatus.INVITED) {
      throw refuse(MESSAGES.DETAIL.MEMBER_JOINED);
    }
    await this.teamRepository.cancel(member.id, userId);
    await this.audit(AUDIT_ACTION.DELETE, member, { email: member.user.email });
    return null;
  }

  async get(userId: string): Promise<MemberRow> {
    const member = await this.teamRepository.findMember(userId);
    if (!member) {
      throw new AppException(ERROR_CODE.NOT_FOUND);
    }
    return member;
  }

  async item(row: MemberRow): Promise<TeamMemberItem> {
    return toTeamMember(row, await this.teamRepository.openLeadCount(row.user.id));
  }

  audit(action: AuditAction, { id }: MemberRow, after: object): Promise<void> {
    return this.auditService.record({
      action,
      entity: AUDIT_ENTITY.MEMBERSHIP,
      entityId: id,
      dealerId: this.context.dealerId,
      after,
    });
  }

  /** Every role but the full-access one, which belongs to the Owner only. */
  private async roleOptions(): Promise<RoleOption[]> {
    const rows = await this.settingsRolesService.rows();
    return rows.filter(({ isLocked }) => !isLocked).map(({ id, name }) => ({ id, name }));
  }

  private async assertRole(roleId: string): Promise<void> {
    if (!(await this.roleOptions()).some(({ id }) => id === roleId)) {
      throw invalid(MESSAGES.DETAIL.ROLE_INVALID);
    }
  }

  private async assertTeams(teamIds: string[]): Promise<void> {
    if ((await this.teamRepository.countTeams(teamIds)) !== teamIds.length) {
      throw invalid(MESSAGES.DETAIL.TEAM_INVALID);
    }
  }

  private async sendInvite({ user }: MemberRow, token: string): Promise<boolean> {
    const tenantName = await this.teamRepository.tenantName();
    return this.mailService.sendInvite({ to: user.email, name: user.name, tenantName, token });
  }
}
