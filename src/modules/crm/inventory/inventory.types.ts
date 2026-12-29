import type { JourneyStage, LeadStatus, Prisma } from '@prisma/client';
import type { UserSummary } from '../leads/leads.types';
import { memberSelect } from '../leads/leads.types';
import type { z } from 'zod';
import type { listVehiclesSchema } from './dto/list-vehicles.dto';

export type ListVehiclesDto = z.infer<typeof listVehiclesSchema>;

export type VehicleFilters = Omit<ListVehiclesDto, 'page' | 'limit' | 'sort'>;

export const VEHICLE_SELECT = {
  id: true,
  stockNumber: true,
  vin: true,
  year: true,
  make: true,
  model: true,
  trim: true,
  exteriorColour: true,
  condition: true,
  odometerKm: true,
  advertisedPrice: true,
  imageUrl: true,
  availability: true,
  bodyStyle: true,
  interiorColour: true,
  seats: true,
  transmission: true,
  drivetrain: true,
  fuelType: true,
  photos: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.VehicleSelect;

export const VEHICLE_ROW_SELECT = {
  ...VEHICLE_SELECT,
  _count: { select: { leads: true } },
} satisfies Prisma.VehicleSelect;

export type VehicleItem = Prisma.VehicleGetPayload<{ select: typeof VEHICLE_SELECT }>;

export type VehicleRow = Prisma.VehicleGetPayload<{ select: typeof VEHICLE_ROW_SELECT }>;

export const VEHICLE_DETAIL_SELECT = {
  ...VEHICLE_ROW_SELECT,
  extraDetails: true,
} satisfies Prisma.VehicleSelect;

export type VehicleDetailRow = Prisma.VehicleGetPayload<{ select: typeof VEHICLE_DETAIL_SELECT }>;

/** A list row: days in stock count from the day the vehicle came in (its created date). */
export type VehicleListItem = VehicleItem & {
  /** YYYY-MM-DD */
  stockedAt: string;
  daysInStock: number;
  /** Open and closed leads that want this vehicle. */
  leadCount: number;
};

/** The parts of a vehicle its name is made of. */
export type VehicleNameParts = Pick<VehicleItem, 'year' | 'make' | 'model' | 'trim'>;

/** A lead that wants the vehicle, with when the vehicle was added to it. */
export const vehicleLeadSelect = (dealerId: string, vehicleId: string) =>
  ({
    id: true,
    statusCode: true,
    journeyStage: true,
    lastActivityAt: true,
    customer: { select: { firstName: true, lastName: true } },
    owner: { select: memberSelect(dealerId) },
    vehicles: {
      where: { inventoryVehicleId: vehicleId },
      select: { id: true, createdAt: true },
      take: 1,
    },
  }) satisfies Prisma.LeadSelect;

export type VehicleLeadRow = Prisma.LeadGetPayload<{
  select: ReturnType<typeof vehicleLeadSelect>;
}>;

export interface VehicleLead {
  id: string;
  name: string;
  statusCode: LeadStatus;
  journeyStage: JourneyStage;
  owner: UserSummary | null;
  lastActivityAt: Date | null;
}

export type TimelineKind = 'synced' | 'lead' | 'sold';

export interface TimelineEvent {
  id: string;
  at: Date;
  kind: TimelineKind;
  text: string;
}

/** Response of GET /inventory/:id. The null parts wait for the DMS to send them. */
export type VehicleDetail = VehicleListItem & {
  photos: string[];
  leads: VehicleLead[];
  timeline: TimelineEvent[];
  extraDetails: Prisma.JsonValue;
  spec: null;
  pricing: null;
  disclosures: null;
  checks: null;
  carfaxUrl: null;
};

export type NumberRange = { gte?: number; lte?: number };

export type DateRange = { gt?: Date; lte?: Date };
