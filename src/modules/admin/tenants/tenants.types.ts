import type { Prisma, TenantStatus } from '@prisma/client';
import type { z } from 'zod';
import { LOCATION_SELECT, type LocationItem } from '@modules/admin/locations/locations.types';
import type { NewInvite } from '@modules/invitations/invitations.types';
import type { listTenantsSchema, tenantStatusSchema } from './dto/list-tenants.dto';
import type { tenantSchema } from './dto/tenant.dto';

export type TenantDto = z.infer<typeof tenantSchema>;
export type ListTenantsDto = z.infer<typeof listTenantsSchema>;
export type TenantStatusDto = z.infer<typeof tenantStatusSchema>;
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
  createdAt: Date;
}

/** emailSent is null when an edit sent no invite. */
export interface SavedTenant<E extends boolean | null> {
  tenant: TenantItem;
  emailSent: E;
}

/** The dealership to edit and its location; undefined when it has none. */
export interface TenantTarget {
  id: string;
  locationId: string | undefined;
}

export interface OwnerChange {
  membershipId: string;
  invite: NewInvite;
}
