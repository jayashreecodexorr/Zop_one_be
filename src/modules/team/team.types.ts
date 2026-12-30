import type { MembershipStatus, Prisma } from '@prisma/client';
import type { LeadPeople } from '../crm/leads/leads.types';
import type { z } from 'zod';
import type {
  disableMemberSchema,
  inviteMemberSchema,
  reassignLeadsSchema,
  teamSchema,
  updateMemberSchema,
} from './dto/team.dto';

export type InviteMemberDto = z.infer<typeof inviteMemberSchema>;
export type UpdateMemberDto = z.infer<typeof updateMemberSchema>;
export type DisableMemberDto = z.infer<typeof disableMemberSchema>;
export type ReassignLeadsDto = z.infer<typeof reassignLeadsSchema>;
export type TeamDto = z.infer<typeof teamSchema>;

/** A membership of the dealership with what the My team row shows. */
export const MEMBER_SELECT = {
  id: true,
  status: true,
  roleId: true,
  lastUsedAt: true,
  role: { select: { name: true, isLocked: true } },
  user: { select: { id: true, name: true, email: true } },
  teams: { select: { teamId: true } },
  invitations: {
    where: { acceptedAt: null },
    select: { createdAt: true, expiresAt: true },
    orderBy: { createdAt: 'desc' },
    take: 1,
  },
} satisfies Prisma.MembershipSelect;

export type MemberRow = Prisma.MembershipGetPayload<{ select: typeof MEMBER_SELECT }>;

export const TEAM_SELECT = { id: true, name: true, leadUserId: true } satisfies Prisma.TeamSelect;

export type TeamItem = Prisma.TeamGetPayload<{ select: typeof TEAM_SELECT }>;

export type MemberStatus = 'active' | 'invited' | 'disabled';

/** A row of My team; id is the user id. */
export interface TeamMemberItem {
  id: string;
  name: string;
  email: string;
  roleId: string;
  roleName: string;
  /** Holds the role that keeps every permission: the role stays and the member is never deactivated. */
  isLocked: boolean;
  teamIds: string[];
  status: MemberStatus;
  lastActiveAt: Date | null;
  openLeadsCount: number;
  /** Only while invited. */
  invite: { sentAt: Date; expiresAt: Date } | null;
}

export interface RoleOption {
  id: string;
  name: string;
}

/** Response of GET /settings/team. */
export interface TeamList {
  members: TeamMemberItem[];
  roles: RoleOption[];
  teams: TeamItem[];
}

export type MemberStatusMap = Readonly<Record<MembershipStatus, MemberStatus>>;

/** A new member: the dealership's membership, the user found by email or made, and the invite. */
export interface NewMember {
  dto: InviteMemberDto;
  invite: { tokenHash: string; expiresAt: Date };
}

/** Response of POST /settings/team/:id/reassign-leads. */
export interface ReassignResult {
  moved: number;
}

/** An open lead a reassign moves, with its team. */
export type MovedLead = LeadPeople & { id: string };
