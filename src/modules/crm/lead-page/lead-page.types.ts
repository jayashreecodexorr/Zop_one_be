import type { ActivityChannel, NextActionType, Prisma } from '@prisma/client';
import type { z } from 'zod';
import { JOURNEY_SELECT } from '../journey/journey.constants';
import type { OptionLabels } from '../lead-options/lead-options.types';
import type { TenantTx } from '@common/types/repository.types';
import type { Stamp } from '../records/records.types';
import { LEAD_FIELDS_SELECT, type NamedVehicle } from '../leads/leads.types';
import type { LeadDetail } from './lead-detail.types';
import type { updateLeadSchema } from './dto/lead-update.dto';
import type { ITEM_STATUSES } from './lead-page.constants';

export type UpdateLeadDto = z.infer<typeof updateLeadSchema>;
export type NextActionDto = Pick<UpdateLeadDto, 'nextAction' | 'nextActionDone'>;
export type AppointmentDto = NonNullable<UpdateLeadDto['appointment']>;
export type AppointmentStatus = NonNullable<UpdateLeadDto['appointmentStatus']>;
export type StepDto = NonNullable<UpdateLeadDto['journeyStep']>;
export type ShowroomDto = NonNullable<UpdateLeadDto['showroom']>;
export type RequestedItemsDto = NonNullable<UpdateLeadDto['requestedItems']>;
export type ItemStatus = (typeof ITEM_STATUSES)[number];

/** The budget and timeframe columns (the profile of the lead page). */
export const PROFILE_SELECT = {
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
  ownerId: true,
  nextActionType: true,
  nextActionTitle: true,
  isNextActionForAppointment: true,
  appointmentAt: true,
  appointmentPurpose: true,
  isInShowroom: true,
  isFlagged: true,
  lastActivityAt: true,
  updatedAt: true,
  sourceId: true,
  campaignId: true,
  purchaseType: true,
  ...PROFILE_SELECT,
  ...LEAD_FIELDS_SELECT,
  ...JOURNEY_SELECT,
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
  endsAt: Date | null;
  purpose: string;
  appointmentType: string;
  /** Not given keeps the host, or takes the lead owner for a new one. */
  hostId: string | undefined;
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

/** What an edit needs besides the body: checked vehicles, the names of the documents and the person editing. */
export interface EditContext {
  vehicles: NamedVehicle[] | undefined;
  actorId: string;
  documents: OptionLabels;
}

/** What the work part needs: the names of the documents and the vehicles of the lead. */
export interface WorkContext {
  documents: OptionLabels;
  vehicles: VehicleChoice[];
}

export type TradeInDto = NonNullable<UpdateLeadDto['tradeIn']>;

/** A vehicle of interest as compared in an edit. */
export interface VehicleChoice {
  inventoryVehicleId: string | null;
  isPrimary: boolean;
}

/** Response of PATCH /leads/:id: the lead, and whether the documents email went out (null: none asked). */
export type UpdatedLead = LeadDetail & { emailSent: boolean | null };
