import { MembershipStatus } from '@prisma/client';
import type { MemberRow, MemberStatusMap, TeamMemberItem } from './team.types';

const STATUS: MemberStatusMap = {
  [MembershipStatus.ACTIVE]: 'active',
  [MembershipStatus.INVITED]: 'invited',
  [MembershipStatus.INACTIVE]: 'disabled',
};

export const toTeamMember = (row: MemberRow, openLeadsCount: number): TeamMemberItem => {
  const [invite] = row.invitations;
  return {
    id: row.user.id,
    name: row.user.name,
    email: row.user.email,
    roleId: row.roleId,
    roleName: row.role.name,
    isLocked: row.role.isLocked,
    teamIds: row.teams.map(({ teamId }) => teamId),
    status: STATUS[row.status],
    lastActiveAt: row.lastUsedAt,
    openLeadsCount,
    invite:
      row.status === MembershipStatus.INVITED && invite
        ? { sentAt: invite.createdAt, expiresAt: invite.expiresAt }
        : null,
  };
};
