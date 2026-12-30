import type { Prisma } from '@prisma/client';
import type { OptionRow } from '../lead-options/lead-options.types';
import type { VehicleInput } from '@modules/partner/partner.types';
import { Schema } from 'mongoose';
import type { z } from 'zod';
import type { importMappingSchema, importTypeSchema } from './dto/import.dto';
import { IMPORT_FILE_COLLECTION } from './imports.constants';

export type ImportType = z.infer<typeof importTypeSchema>;

export type ImportMappingDto = z.infer<typeof importMappingSchema>;

export type ColumnMapping = ImportMappingDto['mapping'][number];

/** One data row of the file as field → cell text, with its row number in the sheet. */
export interface ImportRecord {
  row: number;
  values: Record<string, string>;
}

/** new: created; update: an existing record changes; skip: left out on purpose; error: cannot be imported. */
export type ImportRowResult = 'new' | 'update' | 'skip' | 'error';

/** One row of the check: values is the file text of each mapped field. */
export interface ImportRowCheck {
  row: number;
  values: Record<string, string>;
  result: ImportRowResult;
  message: string | null;
}

export type ImportRowError = Pick<ImportRowCheck, 'row' | 'message'>;

export type ImportCounts = Record<ImportRowResult, number>;

export interface ImportColumn {
  source: string;
  sample: string;
  field: string;
}

export interface ImportPreview {
  fileId: string;
  fileName: string;
  type: ImportType;
  columns: ImportColumn[];
  /** The first IMPORT_LIMITS.PREVIEW_ROWS rows. */
  rows: ImportRowCheck[];
  counts: ImportCounts;
  totalRows: number;
  /** Every row that cannot be imported, with the reason. */
  errors: ImportRowError[];
}

export interface ImportResult {
  created: number;
  updated: number;
  skipped: number;
  failed: number;
  errors: ImportRowError[];
}

/** An uploaded file before the CSV is read. */
export interface ImportUpload {
  type: string;
  fileName: string;
  buffer: Buffer;
}

/** An uploaded file in MongoDB, read and waiting for its import. */
export interface ImportFile {
  _id: string;
  dealerId: string;
  userId: string;
  type: ImportType;
  fileName: string;
  headers: string[];
  rows: string[][];
  expireAt: Date;
}

export const importFileSchema = new Schema<ImportFile>(
  {
    _id: { type: String, required: true },
    dealerId: { type: String, required: true },
    userId: { type: String, required: true },
    type: { type: String, required: true },
    fileName: String,
    headers: [String],
    rows: [[String]],
    expireAt: { type: Date, required: true },
  },
  { collection: IMPORT_FILE_COLLECTION, versionKey: false },
);
importFileSchema.index({ expireAt: 1 }, { expireAfterSeconds: 0 });

export interface ImportRunOptions {
  isDryRun: boolean;
  storeId?: string | undefined;
}

/** Runs the rows of one import type: always the check, and the save unless it is a dry run. */
export interface ImportPlanner {
  run(records: ImportRecord[], options: ImportRunOptions): Promise<ImportRowCheck[]>;
}

/** A person read from a row; error is set when the row cannot be used. */
export interface PersonInput {
  firstName: string;
  lastName: string;
  phone: string | null;
  phoneKey: string | null;
  email: string | null;
}

export type PersonOrError = { person: PersonInput } | { error: string };

export interface KnownCustomer {
  id: string;
  phoneKey: string | null;
  email: string | null;
}

export const KNOWN_CUSTOMER_SELECT = {
  id: true,
  phoneKey: true,
  email: true,
} satisfies Prisma.CustomerSelect;

/** An open lead a row changes, with the vehicles that are on it. */
export interface OpenLead {
  id: string;
  vehicles: { id: string; inventoryVehicleId: string | null; name: string }[];
}

export interface LeadUpdate {
  id: string;
  data: Prisma.LeadUncheckedUpdateManyInput;
  /** The vehicle on the lead that becomes the main one; null when the row adds it. */
  primaryVehicle?: string | null;
}

export interface LeadWrites {
  leadUpdates: LeadUpdate[];
  customers: Prisma.CustomerCreateManyInput[];
  customerUpdates: CustomerUpdate[];
  leads: Prisma.LeadCreateManyInput[];
  vehicles: Prisma.LeadVehicleCreateManyInput[];
  notes: Prisma.LeadNoteCreateManyInput[];
  logs: Prisma.LeadLogCreateManyInput[];
}

export interface CustomerUpdate {
  id: string;
  data: Prisma.CustomerUpdateInput;
}

export interface CustomerWrites {
  creates: Prisma.CustomerCreateManyInput[];
  updates: CustomerUpdate[];
}

export const VEHICLE_REF_SELECT = {
  id: true,
  stockNumber: true,
  vin: true,
  availability: true,
  year: true,
  make: true,
  model: true,
  trim: true,
} satisfies Prisma.VehicleSelect;

export type VehicleRef = Prisma.VehicleGetPayload<{ select: typeof VEHICLE_REF_SELECT }>;

/** How a person row relates to the dealership and to the rows above it. */
export type PersonMatch =
  | { kind: 'error'; message: string }
  | { kind: 'repeat'; person: PersonInput; usedRow: number }
  | { kind: 'known'; person: PersonInput; customer: KnownCustomer }
  | { kind: 'new'; person: PersonInput };

export interface VehicleWrites {
  creates: Prisma.VehicleCreateManyInput[];
  updates: { id: string; data: Prisma.VehicleUpdateInput }[];
}

/** What a lead row needs to become a lead. */
export interface LeadRowArgs {
  person: PersonInput;
  customerId: string | null;
  values: Record<string, string>;
  vehicle: VehicleRef | undefined;
}

export type LeadRowVehicle = Pick<LeadRowArgs, 'values' | 'vehicle'>;

/** What tells which vehicle a row is. */
export type VehicleKeys = Pick<VehicleInput, 'stockNumber' | 'vin'>;

/** The inventory vehicle of a row, and its new stock number when the file has another one. */
export interface VehicleMatch {
  existing?: VehicleRef | undefined;
  stockNumber?: string | undefined;
}

/** The same for every row of one import. */
export interface LeadImportScope {
  dealerId: string;
  storeId: string;
  actorId: string;
  /** The lead sources and purchase types of the dealership. */
  sources: OptionRow[];
  types: OptionRow[];
}
