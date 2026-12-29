import { MembershipStatus, type Prisma, type TenantStatus } from '@prisma/client';
import type { z } from 'zod';
import { LOCATION_SELECT, type LocationItem } from '@modules/admin/locations/locations.types';
import type { NewInvite } from '@modules/invitations/invitations.types';
import type { listTenantsSchema, tenantStatusSchema } from './dto/list-tenants.dto';
import type { createTenantSchema, tenantSchema } from './dto/tenant.dto';
import type { DMS_NOT_CONNECTED, TENANT_ACTION } from './tenants.constants';

export type TenantDto = z.infer<typeof tenantSchema>;
export type CreateTenantDto = z.infer<typeof createTenantSchema>;
export type ListTenantsDto = z.infer<typeof listTenantsSchema>;
export type TenantStatusDto = z.infer<typeof tenantStatusSchema>;
/** The actions that keep the dealership. */
export type TenantStatusAction = Exclude<TenantStatusDto['action'], typeof TENANT_ACTION.DELETE>;
export type TenantFilters = Pick<ListTenantsDto, 'search' | 'status'>;

/** The oldest location is the dealership's location (older dealerships may have more). */
const FIRST_LOCATION = { orderBy: { createdAt: 'asc' }, take: 1 } as const;

export const TENANT_SELECT = {
  id: true,
  name: true,
  status: true,
  ownerName: true,
  email: true,
  phone: true,
  logoUrl: true,
  createdAt: true,
  locations: { select: LOCATION_SELECT, ...FIRST_LOCATION },
  _count: { select: { memberships: { where: { status: { not: MembershipStatus.INACTIVE } } } } },
} satisfies Prisma.TenantSelect;

export type TenantRow = Prisma.TenantGetPayload<{ select: typeof TENANT_SELECT }>;

/** What an edit, a status change or a new invite needs to know first. */
export const TENANT_STATE_SELECT = {
  id: true,
  name: true,
  status: true,
  ownerName: true,
  email: true,
  locations: { select: { id: true }, ...FIRST_LOCATION },
  // The owner holds the locked role of the dealership
  memberships: { where: { role: { isLocked: true } }, select: { id: true }, take: 1 },
} satisfies Prisma.TenantSelect;

export type TenantState = Prisma.TenantGetPayload<{ select: typeof TENANT_STATE_SELECT }>;

/** A dealership in the list and on its own page. */
export interface TenantItem {
  id: string;
  name: string;
  status: TenantStatus;
  owner: { name: string; email: string; phone: string };
  logoUrl: string | null;
  /** Null only for broken data: every dealership is created with its location. */
  location: LocationItem | null;
  /** Users with a login in the dealership, invited ones included. */
  usersCount: number;
  dmsStatus: typeof DMS_NOT_CONNECTED;
  createdAt: Date;
}

/** Response of GET /admin/tenants/stats. */
export interface TenantStats {
  total: number;
  active: number;
  invited: number;
  suspended: number;
}

/** emailSent is null when no invite was needed. */
export interface SavedTenant<E extends boolean | null> {
  tenant: TenantItem;
  emailSent: E;
}

/** Response of POST /admin/tenants. initialPassword is null when the owner was invited. */
export interface CreatedTenant extends SavedTenant<boolean | null> {
  initialPassword: string | null;
}

/** The dealership to edit and its location; undefined when it has none. */
export interface TenantTarget {
  id: string;
  locationId: string | undefined;
}

/** Files to remove after the rows of a deleted dealership are gone. */
export interface ErasedFiles {
  storageKeys: string[];
  /** Null without a logo, or when another dealership uses the same one. */
  logoUrl: string | null;
}

export interface OwnerChange {
  membershipId: string;
  invite: NewInvite;
}
