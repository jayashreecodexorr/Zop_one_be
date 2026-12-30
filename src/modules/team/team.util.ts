import { MembershipStatus } from '@prisma/client';
import type { MemberRow, MemberStatusMap, MovedLead, TeamMemberItem } from './team.types';

const STATUS: MemberStatusMap = {
  [MembershipStatus.ACTIVE]: 'active',
  [MembershipStatus.INVITED]: 'invited',
  [MembershipStatus.INACTIVE]: 'disabled',
};

/** The new person takes the place of the old one in each team, and stays in it once. */
export const replaceMember = (leads: MovedLead[], from: string, to: string): MovedLead[] =>
  leads.map(({ id, ownerId, bdcIds }) => ({
    id,
    ownerId: ownerId === from ? to : ownerId,
    bdcIds: [...new Set(bdcIds.map((userId) => (userId === from ? to : userId)))],
  }));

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
