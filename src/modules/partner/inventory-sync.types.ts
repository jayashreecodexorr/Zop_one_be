import type { InventoryRecordStatus, Prisma } from '@prisma/client';
import type { NewVehicle, SourceMapping, VehicleInput } from './partner.types';

export const SYNC_SOURCE_SELECT = {
  dealerId: true,
  mapping: true,
  tenant: {
    select: { locations: { select: { id: true }, orderBy: { createdAt: 'asc' }, take: 1 } },
  },
} satisfies Prisma.InventorySourceSelect;

export interface SyncSource {
  id: string;
  dealerId: string;
  locationId: string | null;
  mapping: SourceMapping;
}

/** One vehicle as it came, with its place in the list. */
export interface SyncItem {
  index: number;
  payload: unknown;
}

export interface SyncRow extends SyncItem {
  payloadHash: string;
  externalKey: string;
  /** Null: no stock number and no VIN was found. */
  input: VehicleInput | null;
  sourceUpdatedAt: Date | null;
  receivedAt: Date;
}

export interface SplitRows {
  rows: SyncRow[];
  repeats: SyncRow[];
}

export const RECORD_SELECT = {
  externalKey: true,
  payloadHash: true,
  status: true,
  vehicleId: true,
  sourceUpdatedAt: true,
  processedAt: true,
} satisfies Prisma.InventoryRecordSelect;

export type KnownRecord = Prisma.InventoryRecordGetPayload<{ select: typeof RECORD_SELECT }>;

export const EXISTING_VEHICLE_SELECT = {
  id: true,
  stockNumber: true,
  vin: true,
  availability: true,
  updatedAt: true,
} satisfies Prisma.VehicleSelect;

export type ExistingVehicle = Prisma.VehicleGetPayload<{ select: typeof EXISTING_VEHICLE_SELECT }>;

/** What is saved already for the rows of one transaction. */
export interface SyncState {
  records: KnownRecord[];
  vehicles: ExistingVehicle[];
}

/** skipped: an older copy than the saved one, or a repeat in the same list. */
export type SyncResult = 'created' | 'updated' | 'sold' | 'unchanged' | 'skipped' | 'failed';

export interface SyncOutcome {
  row: SyncRow;
  result: SyncResult;
  message: string | null;
}

export interface VehicleCreate {
  id: string;
  input: NewVehicle;
}

export interface VehicleUpdate {
  id: string;
  input: VehicleInput;
  /** Set when the stock number of the vehicle changed and no other vehicle has it. */
  stockNumber: string | undefined;
}

export interface RecordWrite {
  row: SyncRow;
  vehicleId: string | null;
  status: InventoryRecordStatus;
  message: string | null;
}

export interface SyncPlan {
  creates: VehicleCreate[];
  updates: VehicleUpdate[];
  records: RecordWrite[];
  /** Records that go away: the payload of a repeat under a key made from its stock number. */
  staleKeys: string[];
  outcomes: SyncOutcome[];
}

/** A source with records to read again. */
export type PendingSource = Pick<SyncSource, 'id' | 'dealerId'>;

/** How one row changes the inventory. */
export interface RowPlan {
  result: SyncResult;
  message?: string;
  create?: VehicleCreate;
  update?: VehicleUpdate;
  vehicleId?: string | null;
}
