import type { LeadEvent, LeadStatus, Prisma, RequestedItemStatus } from '@prisma/client';
import type { VehicleListItem } from '../inventory/inventory.types';
import type { MILESTONE_SELECT } from '../journey/journey.constants';
import type { LastAppointment, StepRow } from '../journey/journey.types';
import type { OptionRow } from '../lead-options/lead-options.types';
import {
  LEAD_FIELDS_SELECT,
  leadListSelect,
  type Engagement,
  type LeadListItem,
  type UserSummary,
} from '../leads/leads.types';
import { PROFILE_SELECT } from './lead-page.types';

/** A log entry with the name of the person who did it. */
const LOG_SELECT = {
  id: true,
  type: true,
  fromStatus: true,
  status: true,
  stage: true,
  event: true,
  detail: true,
  assigneeIds: true,
  createdAt: true,
  actor: { select: { name: true } },
} satisfies Prisma.LeadLogSelect;

const OPEN_TASK = { status: { in: ['open', 'in_progress'] } } satisfies Prisma.TaskWhereInput;

const DETAIL_APPOINTMENTS = {
  select: {
    id: true,
    startsAt: true,
    endsAt: true,
    purpose: true,
    appointmentType: true,
    hostId: true,
    status: true,
  },
  orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }],
} satisfies Prisma.Lead$appointmentsArgs;

/** The newest pinned note. */
const DETAIL_PINNED = {
  where: { isPinned: true, recordType: 'lead' },
  select: { id: true, body: true, createdAt: true, author: { select: { name: true } } },
  orderBy: { createdAt: 'desc' },
  take: 1,
} satisfies Prisma.Lead$notesArgs;

/** The customer as the forms of the lead show it. */
const LEAD_CUSTOMER_SELECT = {
  firstName: true,
  lastName: true,
  phone: true,
  mobile: true,
  email: true,
  preferredChannel: true,
  languageCode: true,
  emailOptOut: true,
  smsOptOut: true,
  rowVersion: true,
} satisfies Prisma.CustomerSelect;

const DETAIL_COUNTS = {
  notes: { where: { recordType: 'lead' } },
  inquiries: true,
  appraisals: true,
  vehicles: true,
  communications: true,
  tasks: { where: OPEN_TASK },
} satisfies Prisma.LeadCountOutputTypeSelect;

const DETAIL_VEHICLES = {
  select: {
    id: true,
    name: true,
    isPrimary: true,
    inventoryVehicleId: true,
    status: true,
    worksheets: {
      select: { latestVersionId: true },
      orderBy: { createdAt: 'desc' },
      take: 1,
    },
    _count: { select: { worksheets: true } },
  },
  orderBy: [{ isPrimary: 'desc' }, { name: 'asc' }],
} satisfies Prisma.Lead$vehiclesArgs;

export const leadDetailSelect = (dealerId: string) =>
  ({
    ...leadListSelect(dealerId),
    customerId: true,
    customer: { select: LEAD_CUSTOMER_SELECT },
    tenant: { select: { name: true } },
    ownerId: true,
    vehicles: DETAIL_VEHICLES,
    tasks: { where: OPEN_TASK, select: { id: true }, orderBy: { dueAt: 'asc' }, take: 1 },
    ...PROFILE_SELECT,
    ...LEAD_FIELDS_SELECT,
    appointments: DETAIL_APPOINTMENTS,
    socialLeadId: true,
    originalMessage: true,
    createdAt: true,
    credit: { select: { id: true, status: true } },
    isFlagged: true,
    isInShowroom: true,
    lastContactAt: true,
    extraDetails: true,
    tradeIn: { select: { vehicle: true, tradeValue: true, payoffAmount: true, isAgreed: true } },
    requestedItems: {
      select: { id: true, documentType: true, status: true, dueOn: true, reason: true },
    },
    notes: DETAIL_PINNED,
    logs: { select: LOG_SELECT, orderBy: [{ createdAt: 'asc' }, { id: 'asc' }] },
    _count: { select: DETAIL_COUNTS },
  }) satisfies Prisma.LeadSelect;

export type LeadDetailRow = Prisma.LeadGetPayload<{ select: ReturnType<typeof leadDetailSelect> }>;

export type LogRow = LeadDetailRow['logs'][number];

export interface LogEntry {
  id: string;
  type: LogRow['type'];
  author: string;
  at: Date;
  from?: LeadStatus | null;
  status?: LeadStatus;
  stage?: string;
  event?: LeadEvent;
  detail?: string | null;
  assignees?: UserSummary[];
}

export interface LeadVehicleItem {
  vehicleInterestId: string;
  status: string;
  name: string;
  isPrimary: boolean;
  /** Null when the vehicle is no longer in the inventory. */
  inventory: VehicleListItem | null;
  quotesCount: number;
}

export interface RequestedItem {
  /** Null while it is missing: nobody asked for it yet. */
  id: string | null;
  documentType: string;
  label: string;
  status: RequestedItemStatus | 'missing';
  /** YYYY-MM-DD */
  dueOn: string | null;
  /** Why it was rejected or waived. */
  reason: string | null;
}

/** The booked appointment, as the form that moves it needs it. */
export interface NextAppointment {
  id: string;
  appointmentType: string;
  startsAt: Date;
  endsAt: Date | null;
  host: UserSummary | null;
}

/** Response of GET /leads/:id and of every change on the lead page. */
export interface LeadDetail extends Omit<LeadListItem, 'vehicles'> {
  conversationId: string;
  dealership: string;
  customerId: string;
  customer: LeadDetailRow['customer'];
  ownerId: string | null;
  /** The BDC people of the lead. */
  bdc: UserSummary[];
  vehicles: LeadVehicleItem[];
  pinnedNote: { body: string; author: string; at: Date } | null;
  extraDetails: Prisma.JsonValue;
  fields: Omit<Pick<LeadDetailRow, keyof typeof LEAD_FIELDS_SELECT>, 'storeVisitDate'> & {
    /** YYYY-MM-DD */
    storeVisitDate: string | null;
    socialLeadId: string | null;
    originalMessage: string | null;
  };
  milestones: Pick<LeadDetailRow, keyof typeof MILESTONE_SELECT | 'createdAt'>;
  /** The latest one that is over; null when there is none. */
  lastAppointment: LastAppointment | null;
  nextTaskId: string | null;
  nextAppointmentId: string | null;
  nextAppointment: NextAppointment | null;
  pinnedNoteId: string | null;
  /** The newest quote version of each vehicle that has one. */
  latestQuoteIds: { vehicleInterestId: string; worksheetVersionId: string }[];
  tabCounts: Record<'inquiries' | 'appraisals' | 'vehicles' | 'tasks' | 'notes', number>;
  deliveryStage: null;
  isInShowroom: boolean;
  log: LogEntry[];
  engagement: Engagement;
  lastContactAt: Date | null;
  isFlagged: boolean;
  profile: Pick<LeadDetailRow, keyof typeof PROFILE_SELECT>;
  credit: LeadDetailRow['credit'];
  tradeIn: LeadDetailRow['tradeIn'];
  requestedItems: RequestedItem[];
}

/** People, vehicles and documents a detail names by id, read once for the whole lead. */
export interface DetailLookups {
  people: Map<string, UserSummary>;
  vehicles: Map<string, VehicleListItem>;
  documents: OptionRow[];
  steps: readonly StepRow[];
}
