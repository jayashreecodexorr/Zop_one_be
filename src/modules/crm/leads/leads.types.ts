import type { ActivityChannel, NextActionType, Prisma } from '@prisma/client';
import type { z } from 'zod';
import type { PageArgs } from '@common/types/pagination.types';
import { JOURNEY_SELECT } from '../journey/journey.constants';
import type { JourneyItem } from '../journey/journey.types';
import type { createLeadSchema } from './dto/create-lead.dto';
import type { leadStatsSchema, listLeadsSchema } from './dto/list-leads.dto';

export type CreateLeadDto = z.infer<typeof createLeadSchema>;
export type ListLeadsDto = z.infer<typeof listLeadsSchema>;
export type LeadStatsDto = z.infer<typeof leadStatsSchema>;
export type LeadFilters = Omit<ListLeadsDto, keyof PageArgs | 'sort' | 'storeId'>;

/** The owner's role name in this dealership is the title shown next to the name. */
export const memberSelect = (dealerId: string) =>
  ({
    id: true,
    name: true,
    memberships: { where: { dealerId }, select: { role: { select: { name: true } } } },
  }) satisfies Prisma.UserSelect;

/** The team of a lead: its main person and the BDC people. */
export interface LeadPeople {
  ownerId: string | null;
  bdcIds: string[];
}

/** When the customer last answered, and when anything last happened. */
export type ContactTimes = Record<'lastContactAt' | 'lastActivityAt', Date | null>;

/** A reply or a connected call engages; anything sent without one is an attempt. */
export type Engagement = 'no_contact' | 'attempted' | 'engaged';

/** Columns of the dictionary that only the lead page shows. */
export const LEAD_FIELDS_SELECT = {
  subsourceId: true,
  bdcIds: true,
  leadType: true,
  financeAdvisorId: true,
  paymentFrequency: true,
  maxBiweeklyBudget: true,
  hasTrade: true,
  cosignerAvailable: true,
  storeVisitDate: true,
  beBackAt: true,
  conversationState: true,
} satisfies Prisma.LeadSelect;

export const leadListSelect = (dealerId: string) =>
  ({
    id: true,
    leadNumber: true,
    sourceId: true,
    campaignId: true,
    statusCode: true,
    purchaseType: true,
    ...JOURNEY_SELECT,
    isUnread: true,
    lastActivityAt: true,
    lastActivityChannel: true,
    nextActionType: true,
    nextActionTitle: true,
    nextActionDueAt: true,
    isNextActionForAppointment: true,
    appointmentAt: true,
    appointmentPurpose: true,
    isAppointmentConfirmed: true,
    customer: {
      select: { firstName: true, lastName: true, phone: true, mobile: true, email: true },
    },
    owner: { select: memberSelect(dealerId) },
    vehicles: {
      select: { name: true },
      orderBy: [{ isPrimary: 'desc' }, { name: 'asc' }],
    },
  }) satisfies Prisma.LeadSelect;

export type LeadListRow = Prisma.LeadGetPayload<{ select: ReturnType<typeof leadListSelect> }>;
/** The next action and appointment columns of a lead. */
export type ScheduleFields = Pick<
  LeadListRow,
  | 'nextActionType'
  | 'nextActionTitle'
  | 'nextActionDueAt'
  | 'isNextActionForAppointment'
  | 'appointmentAt'
  | 'appointmentPurpose'
  | 'isAppointmentConfirmed'
>;

export type MemberRow = Prisma.UserGetPayload<{ select: ReturnType<typeof memberSelect> }>;

/** A person shown on a lead, for example its owner. */
export interface UserSummary {
  id: string;
  name: string;
  /** The role name, for example "Sales" or "BDC". */
  title: string;
}

export type ContactChannel = 'call' | 'sms' | 'email';

export interface LeadAppointment {
  startsAt: Date;
  purpose: string;
  isConfirmed: boolean;
}

export interface LeadNextAction {
  type: NextActionType;
  title: string;
  dueAt: Date;
  isOverdue: boolean;
  /** The call to confirm the booked appointment. */
  forAppointment: boolean;
}

/** One row of GET /leads and the response of POST /leads. */
export interface LeadListItem {
  id: string;
  /** For example L-1001. */
  leadNumber: string | null;
  name: string;
  /** Empty when not known. */
  phone: string;
  email: string;
  contactChannels: ContactChannel[];
  owner: UserSummary | null;
  sourceId: string;
  campaignId: string | null;
  statusCode: LeadListRow['statusCode'];
  purchaseType: LeadListRow['purchaseType'];
  /** The code of the furthest step the lead reached. */
  journeyStage: string;
  /** Every step of the dealership, in order, with its state on this lead. */
  journey: JourneyItem[];
  /** Names of the vehicles, the primary one first. */
  vehicles: string[];
  appointment: LeadAppointment | null;
  nextAction: LeadNextAction | null;
  /** Null until the first call, message or email. */
  lastActivity: { channel: ActivityChannel; at: Date } | null;
  isUnread: boolean;
}

/** One entry of GET /leads/statuses. */
export interface LeadStatusItem {
  code: LeadListRow['statusCode'];
  label: string;
  /** False when the status closes the lead. */
  isOpen: boolean;
}

/** The stats that are counted from the leads table. */
export type LeadCounts = Pick<
  LeadStats,
  | 'total'
  | 'mine'
  | 'unread'
  | 'untouched'
  | 'soldMonthToDate'
  | 'appointmentsToday'
  | 'inShowroom'
  | 'beBack'
>;

export const EMPTY_COUNTS: LeadCounts = {
  total: 0,
  mine: 0,
  unread: 0,
  untouched: 0,
  soldMonthToDate: 0,
  appointmentsToday: 0,
  inShowroom: 0,
  beBack: 0,
};

/** Response of GET /leads/stats. */
export interface LeadStats {
  total: number;
  mine: number;
  unread: number;
  untouched: number;
  appointmentsToday: number;
  inShowroom: number;
  beBack: number;
  soldMonthToDate: number;
  /** Active members of the dealership, for the owner filter and the Team members list. */
  owners: UserSummary[];
}

/** A vehicle of interest ready to save, with its name from the inventory. */
export interface NamedVehicle {
  inventoryVehicleId: string;
  name: string;
  isPrimary: boolean;
}

/** Everything the repository needs to save a new lead in one transaction. */
export interface NewLead {
  dto: CreateLeadDto;
  storeId: string;
  vehicles: NamedVehicle[];
  actorId: string;
}

/** The saved lead, and whether its customer was already saved (same phone or email, or customerId). */
export interface CreatedLeadRow {
  row: LeadListRow;
  isExistingCustomer: boolean;
}

/** Response of POST /leads. */
export type CreatedLead = LeadListItem & { isExistingCustomer: boolean };

/** Who asks, which locations they may see, and the time of the request (for today and overdue). */
export interface ScopeArgs {
  locationIds: string[];
  userId: string;
  now: Date;
}
