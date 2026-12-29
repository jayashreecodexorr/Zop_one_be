import type {
  ActivityChannel,
  JourneyStage,
  LeadEvent,
  LeadStatus,
  NextActionType,
  Prisma,
  RequestedItemKey,
} from '@prisma/client';
import type { z } from 'zod';
import type { VehicleListItem } from '../inventory/inventory.types';
import type { TenantTx } from '@common/types/repository.types';
import type { Stamp } from '../records/records.types';
import {
  LEAD_FIELDS_SELECT,
  MILESTONE_SELECT,
  leadListSelect,
  memberSelect,
  type LeadListItem,
  type NamedVehicle,
  type UserSummary,
} from '../leads/leads.types';
import type { updateLeadSchema } from './dto/lead-update.dto';
import type { ITEM_STATUSES } from './lead-page.constants';

export type UpdateLeadDto = z.infer<typeof updateLeadSchema>;
export type NextActionDto = Pick<UpdateLeadDto, 'nextAction' | 'nextActionDone'>;
export type AppointmentDto = NonNullable<UpdateLeadDto['appointment']>;
export type AppointmentStatus = NonNullable<UpdateLeadDto['appointmentStatus']>;
export type ShowroomDto = NonNullable<UpdateLeadDto['showroom']>;
export type RequestedItemsDto = NonNullable<UpdateLeadDto['requestedItems']>;
export type ItemStatus = (typeof ITEM_STATUSES)[number];

/** The budget and timeframe columns (the profile of the lead page). */
export const PROFILE_SELECT = {
  customerKind: true,
  budgetMin: true,
  budgetMax: true,
  paymentGoal: true,
  maxDownPayment: true,
  purchaseTimeframe: true,
} satisfies Prisma.LeadSelect;

/** What a change reads before it decides; updatedAt guards against two people changing at once. */
export const LEAD_STATE_SELECT = {
  id: true,
  storeId: true,
  statusCode: true,
  journeyStage: true,
  ownerId: true,
  bdcAgentId: true,
  nextActionType: true,
  nextActionTitle: true,
  isNextActionForAppointment: true,
  appointmentAt: true,
  appointmentPurpose: true,
  isInShowroom: true,
  isFlagged: true,
  lastActivityAt: true,
  updatedAt: true,
  source: true,
  campaign: true,
  purchaseType: true,
  ...PROFILE_SELECT,
  ...LEAD_FIELDS_SELECT,
  ...MILESTONE_SELECT,
  customer: { select: { firstName: true, lastName: true, email: true } },
  tenant: { select: { name: true } },
  tradeIn: { select: { vehicle: true, tradeValue: true, payoffAmount: true, isAgreed: true } },
  vehicles: { select: { inventoryVehicleId: true, isPrimary: true } },
  notes: {
    where: { isPinned: true, recordType: 'lead' },
    select: { body: true },
    orderBy: { createdAt: 'desc' },
    take: 1,
  },
  requestedItems: { select: { documentType: true, status: true } },
} satisfies Prisma.LeadSelect;

export type LeadState = Prisma.LeadGetPayload<{ select: typeof LEAD_STATE_SELECT }>;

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

const DETAIL_COUNTS = {
  notes: { where: { recordType: 'lead' } },
  inquiries: true,
  tasks: { where: { status: { in: ['open', 'in_progress'] } } },
} satisfies Prisma.LeadCountOutputTypeSelect;

const DETAIL_VEHICLES = {
  select: {
    id: true,
    name: true,
    isPrimary: true,
    inventoryVehicleId: true,
    status: true,
    _count: { select: { worksheets: true } },
  },
  orderBy: [{ isPrimary: 'desc' }, { name: 'asc' }],
} satisfies Prisma.Lead$vehiclesArgs;

export const leadDetailSelect = (dealerId: string) =>
  ({
    ...leadListSelect(dealerId),
    customerId: true,
    tenant: { select: { name: true } },
    bdcAgent: { select: memberSelect(dealerId) },
    vehicles: DETAIL_VEHICLES,
    ...PROFILE_SELECT,
    ...LEAD_FIELDS_SELECT,
    ...MILESTONE_SELECT,
    socialLeadId: true,
    originalMessage: true,
    createdAt: true,
    credit: { select: { id: true, status: true } },
    isFlagged: true,
    isInShowroom: true,
    lastContactAt: true,
    extraDetails: true,
    tradeIn: { select: { vehicle: true, tradeValue: true, payoffAmount: true, isAgreed: true } },
    requestedItems: { select: { documentType: true, status: true } },
    notes: {
      where: { isPinned: true, recordType: 'lead' },
      select: { body: true, createdAt: true, author: { select: { name: true } } },
      orderBy: { createdAt: 'desc' },
      take: 1,
    },
    logs: { select: LOG_SELECT, orderBy: [{ createdAt: 'asc' }, { id: 'asc' }] },
    _count: { select: DETAIL_COUNTS },
  }) satisfies Prisma.LeadSelect;

export type LeadDetailRow = Prisma.LeadGetPayload<{ select: ReturnType<typeof leadDetailSelect> }>;

export type LogRow = LeadDetailRow['logs'][number];

export type Engagement = 'engaged' | 'cooling' | 'cold' | 'no_response';

export interface LogEntry {
  id: string;
  type: LogRow['type'];
  author: string;
  at: Date;
  from?: LeadStatus | null;
  status?: LeadStatus;
  stage?: JourneyStage;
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
  documentType: RequestedItemKey;
  status: ItemStatus;
}

/** Response of GET /leads/:id and of every change on the lead page. */
export interface LeadDetail extends Omit<LeadListItem, 'vehicles'> {
  conversationId: string;
  dealership: string;
  customerId: string;
  bdcAgent: UserSummary | null;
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
  inquiriesCount: number;
  tasksCount: number;
  notesCount: number;
  deliveryStage: null;
  isInShowroom: boolean;
  log: LogEntry[];
  engagement: Engagement;
  lastContactAt: Date | null;
  isFlagged: boolean;
  profile: Pick<
    LeadDetailRow,
    | 'customerKind'
    | 'budgetMin'
    | 'budgetMax'
    | 'paymentGoal'
    | 'maxDownPayment'
    | 'purchaseTimeframe'
  >;
  credit: LeadDetailRow['credit'];
  tradeIn: LeadDetailRow['tradeIn'];
  requestedItems: RequestedItem[];
}

/** People and vehicles a detail names by id, read once for the whole lead. */
export interface DetailLookups {
  people: Map<string, UserSummary>;
  vehicles: Map<string, VehicleListItem>;
}

/** A log entry to write; leadId and actorId are added when saved. */
export type LogDraft = Omit<Prisma.LeadLogCreateManyInput, 'leadId' | 'actorId'>;

/** Everything one change saves in one transaction. */
export interface LeadChangeSet {
  data: Prisma.LeadUncheckedUpdateManyInput;
  logs: LogDraft[];
  /** Other rows of the lead (vehicles, trade-in, notes, documents), written in the same transaction. */
  extra: ((tx: TenantTx, leadId: string, stamp: Stamp) => Promise<unknown>)[];
  /** The new next action; null ends the current one, undefined leaves it. */
  nextStep?: NextStep | null;
  /** The booked time, or the new status of the current appointment. */
  appointment?: BookedTime | string;
}

export interface BookedTime {
  startsAt: Date;
  purpose: string;
}

/** A step the CRM adds by itself does not end the task that is open. */
export type NextStep = NextActionInput & { isAuto: boolean };

export interface NextActionInput {
  type: NextActionType;
  title: string;
  dueAt: Date;
}

export type ContactChannel = Extract<ActivityChannel, 'call' | 'sms' | 'email'>;

/** Changes a lead: may throw to refuse; records what to save on the change builder. */
export type LeadMutation<C, R> = (lead: LeadState, changes: C) => R;

/** What one change returns: the lead as it was read, the fresh detail and what the mutation gave back. */
export interface ChangeResult<R> {
  lead: LeadState;
  detail: LeadDetail;
  result: R;
}

/** What an edit needs besides the body: checked vehicles and the person editing. */
export interface EditContext {
  vehicles: NamedVehicle[] | undefined;
  actorId: string;
}

export type TradeInDto = NonNullable<UpdateLeadDto['tradeIn']>;

/** A vehicle of interest as compared in an edit. */
export interface VehicleChoice {
  inventoryVehicleId: string | null;
  isPrimary: boolean;
}

/** Response of PATCH /leads/:id: the lead, and whether the documents email went out (null: none asked). */
export type UpdatedLead = LeadDetail & { emailSent: boolean | null };
