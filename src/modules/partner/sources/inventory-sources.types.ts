import type { InventoryRecordStatus, Prisma } from '@prisma/client';
import type { z } from 'zod';
import type { listRecordsSchema, updateSourceSchema } from './dto/inventory-source.dto';

export type UpdateSourceDto = z.infer<typeof updateSourceSchema>;

export type ListRecordsDto = z.infer<typeof listRecordsSchema>;

export const SOURCE_SELECT = {
  id: true,
  name: true,
  mapping: true,
  lastReceivedAt: true,
  createdAt: true,
} satisfies Prisma.InventorySourceSelect;

export type SourceRow = Prisma.InventorySourceGetPayload<{ select: typeof SOURCE_SELECT }>;

export type StatusCounts = Record<InventoryRecordStatus, number>;

export interface StatusCount {
  sourceId: string;
  status: InventoryRecordStatus;
  count: number;
}

export type InventorySourceItem = SourceRow & { counts: StatusCounts };

/** One field name a source sends. */
export interface SourceField {
  path: string;
  sample: string;
  /** The column it fills, as the API names it; null: an extra detail only. */
  field: string | null;
}

export const RECORD_ITEM_SELECT = {
  id: true,
  externalKey: true,
  vehicleId: true,
  status: true,
  message: true,
  receivedAt: true,
} satisfies Prisma.InventoryRecordSelect;

export type RecordItem = Prisma.InventoryRecordGetPayload<{ select: typeof RECORD_ITEM_SELECT }>;
