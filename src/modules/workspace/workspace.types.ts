import { MembershipStatus, type Prisma } from '@prisma/client';
import type { z } from 'zod';
import type { LoginDto } from '@modules/auth/auth.types';
import type { switchAccountSchema } from './dto/accounts.dto';

export type LinkAccountDto = LoginDto;
export type SwitchAccountDto = z.infer<typeof switchAccountSchema>;

export interface WorkspaceLocation {
  id: string;
  name: string;
}

export interface Workspace {
  locations: WorkspaceLocation[];
}

/** Open dealership memberships of a user, last used first. A login normally has one. */
const OPEN_MEMBERSHIPS = {
  where: { status: MembershipStatus.ACTIVE, dealerId: { not: null }, tenant: { deletedAt: null } },
  orderBy: { lastUsedAt: { sort: 'desc', nulls: 'last' } },
  select: {
    roleId: true,
    dealerId: true,
    role: { select: { name: true } },
    tenant: {
      select: {
        id: true,
        name: true,
        status: true,
        locations: { select: { name: true }, orderBy: { createdAt: 'asc' }, take: 1 },
      },
    },
  },
} satisfies Prisma.User$membershipsArgs;

export const ACCOUNT_SELECT = {
  id: true,
  email: true,
  status: true,
  credentialVersion: true,
  memberships: OPEN_MEMBERSHIPS,
} satisfies Prisma.UserSelect;

export type AccountRow = Prisma.UserGetPayload<{ select: typeof ACCOUNT_SELECT }>;

export type AccountMembership = AccountRow['memberships'][number];

export const LINK_SELECT = {
  credentialVersion: true,
  linkedDealerId: true,
  linkedUser: { select: ACCOUNT_SELECT },
} satisfies Prisma.LinkedAccountSelect;

export type LinkRow = Prisma.LinkedAccountGetPayload<{ select: typeof LINK_SELECT }>;

/** One dealership login: the dealership, its location and the role of that login. */
export interface AccountSummary {
  userId: string;
  email: string;
  /** id of the dealership. */
  dealerId: string;
  tenantName: string;
  locationName: string;
  roleName: string;
}

/** reauth_required: the linked user changed the password after the link was saved. */
export type LinkStatus = 'active' | 'reauth_required';

export interface LinkedAccountItem extends AccountSummary {
  status: LinkStatus;
}

export interface AccountList {
  origin: AccountSummary;
  links: LinkedAccountItem[];
}

export interface NewLink {
  ownerUserId: string;
  linkedUserId: string;
  linkedDealerId: string;
  credentialVersion: number;
}
