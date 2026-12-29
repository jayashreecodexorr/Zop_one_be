import type { ApiKeyScope, Prisma, VehicleCondition, VehicleStatus } from '@prisma/client';
import type { FastifyRequest } from 'fastify';
import { Schema } from 'mongoose';
import { z } from 'zod';
import { PARTNER_LOG_COLLECTION } from './partner.constants';
import type { VEHICLE_FIELDS } from './vehicle-fields.constants';

export const PARTNER_KEY_SELECT = {
  id: true,
  dealerId: true,
  prefix: true,
  lastFour: true,
  scopes: true,
  expiresAt: true,
  revokedAt: true,
  tenant: {
    select: {
      status: true,
      deletedAt: true,
      // A dealership has one location; the oldest is used for older ones with more
      locations: { select: { id: true }, orderBy: { createdAt: 'asc' }, take: 1 },
    },
  },
} satisfies Prisma.ApiKeySelect;

export type PartnerKeyRow = Prisma.ApiKeyGetPayload<{ select: typeof PARTNER_KEY_SELECT }>;

/** The checked API key of a partner call: all its data lands in this dealership and location. */
export interface PartnerKey {
  id: string;
  dealerId: string;
  locationId: string | null;
  prefix: string;
  lastFour: string;
  scopes: ApiKeyScope[];
}

export type PartnerRequest = FastifyRequest & { partner?: PartnerKey };

/** Calls of one key in the current minute. */
export interface CallCount {
  minute: number;
  count: number;
}

/** One partner call as it came in. */
export interface PartnerCall {
  key: PartnerKey;
  method: string;
  path: string;
  headers: Record<string, string>;
  body: unknown;
  idempotencyKey: string | null;
}

/** What the work of a call gives back: data for the partner, a short text for the log. */
export interface PartnerOutcome<T> {
  data: T;
  result: string;
  isDuplicate: boolean;
}

/** A partner field without a column; a type alias so it fits a JSON column. */
export type ExtraDetail = { key: string; value: string };

/** A vehicle column a payload can fill. */
export type VehicleField = keyof typeof VEHICLE_FIELDS;

/** Which field of a source fills a column, as a path such as "pricing.internet". */
export type SourceMapping = Partial<Record<VehicleField, string>>;

/** One named field of a payload; depth 0 is the top level. */
export interface PayloadField {
  path: string;
  key: string;
  value: unknown;
  depth: number;
}

export interface FieldReader {
  /** The value for a column; undefined when the payload has none. */
  pick: (name: VehicleField) => unknown;
  /** The column each path filled. */
  used: Map<string, VehicleField>;
}

/** Undefined: not sent, so a known vehicle keeps what it has. */
export interface VehicleInput {
  stockNumber: string;
  /** Empty when there is none. */
  vin: string;
  year: number | undefined;
  make: string | undefined;
  model: string | undefined;
  trim: string | undefined;
  exteriorColour: string | undefined;
  condition: VehicleCondition | undefined;
  odometerKm: number | undefined;
  advertisedPrice: number | undefined;
  availability: VehicleStatus | undefined;
  stockedAt: Date | undefined;
  vehicleType: string | undefined;
  subStatus: string | undefined;
  bodyStyle: string | undefined;
  interiorColour: string | undefined;
  seats: number | undefined;
  transmission: string | undefined;
  drivetrain: string | undefined;
  fuelType: string | undefined;
  engine: string | undefined;
  doors: number | undefined;
  cylinders: number | undefined;
  displacement: number | undefined;
  photos: string[] | undefined;
  description: string | undefined;
  features: string[] | undefined;
  /** Null ends the special price. */
  specialPrice: number | null | undefined;
  isPriceHidden: boolean | undefined;
  hasFinancing: boolean | undefined;
  hasFinancingSpecial: boolean | undefined;
  websiteUrl: string | undefined;
  carfaxUrl: string | undefined;
  extraDetails: ExtraDetail[];
}

/** A new vehicle needs these. */
export interface NewVehicle extends VehicleInput {
  year: number;
  make: string;
  model: string;
}

/** A vehicle that was not saved: its place in the list sent (from 0) and why. */
export const inventoryErrorSchema = z.object({
  index: z.number(),
  stockNumber: z.string().nullable(),
  vin: z.string().nullable(),
  message: z.string(),
});

/** The defaults read answers saved before these counts existed. */
export const inventoryResultSchema = z.object({
  created: z.number(),
  updated: z.number(),
  sold: z.number(),
  skipped: z.number(),
  unchanged: z.number().default(0),
  failed: z.number().default(0),
  errors: z.array(inventoryErrorSchema).default([]),
});

export type InventoryResult = z.infer<typeof inventoryResultSchema>;

export type InventoryError = z.infer<typeof inventoryErrorSchema>;

/** One partner call in MongoDB. Bodies are kept as JSON text, exactly as they came. */
export interface PartnerLog {
  dealerId: string;
  keyId: string;
  keyPrefix: string;
  keyLastFour: string;
  method: string;
  path: string;
  headers: Record<string, string>;
  requestBody: string | null;
  responseBody: string | null;
  statusCode: number | null;
  result: string;
  isDuplicate: boolean;
  durationMs: number | null;
  idempotencyKey: string | null;
  at: Date;
  /** MongoDB deletes the call after this time. */
  expireAt: Date;
}

export interface PartnerLogEnd {
  statusCode: number;
  result: string;
  isDuplicate: boolean;
  responseBody: string | null;
  durationMs: number;
}

export const partnerLogSchema = new Schema<PartnerLog>(
  {
    dealerId: { type: String, required: true },
    keyId: { type: String, required: true },
    keyPrefix: String,
    keyLastFour: String,
    method: String,
    path: String,
    headers: { type: Schema.Types.Mixed, default: {} },
    requestBody: { type: String, default: null },
    responseBody: { type: String, default: null },
    statusCode: { type: Number, default: null },
    result: { type: String, default: '' },
    isDuplicate: { type: Boolean, default: false },
    durationMs: { type: Number, default: null },
    idempotencyKey: { type: String, default: null },
    at: { type: Date, required: true },
    expireAt: { type: Date, required: true },
  },
  { collection: PARTNER_LOG_COLLECTION, versionKey: false, minimize: false },
);
partnerLogSchema.index({ dealerId: 1, at: -1 });
partnerLogSchema.index({ keyId: 1, idempotencyKey: 1 });
partnerLogSchema.index({ expireAt: 1 }, { expireAfterSeconds: 0 });
