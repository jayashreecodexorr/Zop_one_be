import type { JourneyStage, LeadSource, LeadStatus, Prisma } from '@prisma/client';
import type { PaginatedList } from '@common/types/pagination.types';
import { memberSelect, type UserSummary } from '../leads/leads.types';
import type { CUSTOMER_FILTERS, CUSTOMER_SORTS } from './customers.constants';
import type { z } from 'zod';
import type { listCustomersSchema } from './dto/customer.dto';

export type ListCustomersDto = z.infer<typeof listCustomersSchema>;

const CUSTOMER_BASE_SELECT = {
  id: true,
  firstName: true,
  lastName: true,
  phone: true,
  email: true,
} satisfies Prisma.CustomerSelect;

export const CUSTOMER_SELECT = {
  ...CUSTOMER_BASE_SELECT,
  createdAt: true,
  leads: {
    where: { deletedAt: null },
    select: { statusCode: true, lastActivityAt: true, createdAt: true },
  },
} satisfies Prisma.CustomerSelect;

export type CustomerRow = Prisma.CustomerGetPayload<{ select: typeof CUSTOMER_SELECT }>;

/** One person of the dealership, as GET /customers sends it. */
export interface CustomerItem {
  id: string;
  name: string;
  /** Empty when not known. */
  phone: string;
  email: string;
  leadsCount: number;
  openLeadsCount: number;
  lastActivityAt: Date;
  createdAt: Date;
}

export type CustomerFilter = (typeof CUSTOMER_FILTERS)[number];
export type CustomerSort = (typeof CUSTOMER_SORTS)[number];
export type CustomerCounts = Record<CustomerFilter, number>;

/** Response of GET /customers; counts are of all the user's customers, for the chips. */
export type CustomerList = PaginatedList<CustomerItem> & { counts: CustomerCounts };

/** What every customers query is scoped by. */
export interface CustomerScope {
  dealerId: string;
  locationIds: string[];
  monthStart: Date;
}

export const customerLeadSelect = (dealerId: string) =>
  ({
    id: true,
    statusCode: true,
    journeyStage: true,
    source: true,
    createdAt: true,
    owner: { select: memberSelect(dealerId) },
    vehicles: { where: { isPrimary: true }, select: { name: true }, take: 1 },
  }) satisfies Prisma.LeadSelect;

export type CustomerLeadRow = Prisma.LeadGetPayload<{
  select: ReturnType<typeof customerLeadSelect>;
}>;

export interface CustomerLead {
  id: string;
  statusCode: LeadStatus;
  journeyStage: JourneyStage;
  source: LeadSource;
  /** The primary vehicle; null when none was named. */
  vehicle: string | null;
  owner: UserSummary | null;
  createdAt: Date;
}

/** Response of GET /customers/:id. */
export type CustomerDetail = CustomerItem & { leads: CustomerLead[] };

export interface PersonName {
  firstName: string;
  lastName: string;
}

export interface LeadStatusRow {
  statusCode: LeadStatus;
}

/** A row of a raw query that reads ids only. */
export interface IdRow {
  id: string;
}
