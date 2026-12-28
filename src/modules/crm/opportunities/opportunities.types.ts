import type { JourneyStage, LeadSource, Prisma } from '@prisma/client';
import type { z } from 'zod';
import {
  memberSelect,
  type LeadAppointment,
  type LeadNextAction,
  type UserSummary,
} from '../leads/leads.types';
import type { boardSchema, lostSchema } from './dto/opportunities.dto';
import type { BOARD_STAGES, LOST_STATUSES } from './opportunities.constants';

export type BoardDto = z.infer<typeof boardSchema>;
export type LostDto = z.infer<typeof lostSchema>;
export type BoardStage = (typeof BOARD_STAGES)[number];
export type LostStatus = (typeof LOST_STATUSES)[number];
export type OpenStage = Exclude<JourneyStage, 'sold'>;
export type BoardFilters = Omit<BoardDto, 'storeId'>;

/** Who asks and where: the base of every board query. */
export interface BoardScope {
  locationIds: string[];
  userId: string;
  now: Date;
}

const primaryVehicle = {
  select: { name: true },
  orderBy: [{ isPrimary: 'desc' }, { name: 'asc' }],
} satisfies Prisma.Lead$vehiclesArgs;

export const cardSelect = (dealerId: string) =>
  ({
    id: true,
    source: true,
    journeyStage: true,
    stageChangedAt: true,
    isFlagged: true,
    nextActionType: true,
    nextActionTitle: true,
    nextActionDueAt: true,
    isNextActionForAppointment: true,
    appointmentAt: true,
    appointmentPurpose: true,
    isAppointmentConfirmed: true,
    customer: { select: { firstName: true, lastName: true } },
    owner: { select: memberSelect(dealerId) },
    vehicles: primaryVehicle,
  }) satisfies Prisma.LeadSelect;

export type CardRow = Prisma.LeadGetPayload<{ select: ReturnType<typeof cardSelect> }>;

export const lostSelect = (dealerId: string) =>
  ({
    id: true,
    statusCode: true,
    statusReason: true,
    closedAt: true,
    updatedAt: true,
    customer: { select: { firstName: true, lastName: true } },
    owner: { select: memberSelect(dealerId) },
    vehicles: { ...primaryVehicle, take: 1 },
  }) satisfies Prisma.LeadSelect;

export type LostRow = Prisma.LeadGetPayload<{ select: ReturnType<typeof lostSelect> }>;

export interface StageGroup {
  journeyStage: CardRow['journeyStage'];
  _count: { _all: number };
}

export interface StageCount {
  stage: BoardStage;
  count: number;
}

/** An open lead as a card of the board. */
export interface OpportunityCard {
  leadId: string;
  name: string;
  /** The primary vehicle; empty when the lead has none. */
  vehicle: string;
  /** How many more vehicles the customer looks at. */
  moreVehicles: number;
  source: LeadSource;
  stage: BoardStage;
  owner: UserSummary | null;
  daysInStage: number;
  /** A flagged lead. */
  isHot: boolean;
  nextAction: LeadNextAction | null;
  appointment: LeadAppointment | null;
  /** Quotes are made in the DMS: always null for now. */
  quoteTotal: number | null;
}

export interface BoardTabs {
  mine: number;
  /** Null without leads.viewAll. */
  all: number | null;
  lost: number;
}

/** Response of GET /opportunities. Column counts follow the filters; tab counts do not. */
export interface OpportunityBoard {
  stages: StageCount[];
  items: OpportunityCard[];
  tabs: BoardTabs;
}

/** Row of GET /opportunities/lost. */
export interface LostOpportunity {
  leadId: string;
  name: string;
  vehicle: string;
  statusCode: LostStatus;
  /** What the user wrote when closing the lead. */
  reason: string | null;
  lostAt: Date;
  owner: UserSummary | null;
}
