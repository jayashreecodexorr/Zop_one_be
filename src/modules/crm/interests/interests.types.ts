import type { Prisma } from '@prisma/client';
import type { z } from 'zod';
import type { VehicleListItem } from '../inventory/inventory.types';
import type { StoredFile } from '../records/records.types';
import type {
  createDriveSchema,
  createInterestSchema,
  updateDriveSchema,
  updateInterestSchema,
} from './dto/interest.dto';

export type CreateInterestDto = z.infer<typeof createInterestSchema>;
export type UpdateInterestDto = z.infer<typeof updateInterestSchema>;
export type CreateDriveDto = z.infer<typeof createDriveSchema>;
export type UpdateDriveDto = z.infer<typeof updateDriveSchema>;

export const INTEREST_INCLUDE = {
  vehicle: { select: { vin: true, imageUrl: true, photos: true } },
  testDrives: { orderBy: [{ createdAt: 'desc' }, { id: 'desc' }] },
  worksheets: { select: { id: true, versions: { select: { id: true } } } },
} satisfies Prisma.LeadVehicleInclude;

export type InterestRow = Prisma.LeadVehicleGetPayload<{ include: typeof INTEREST_INCLUDE }>;
export type DriveRow = InterestRow['testDrives'][number];

/** The times of a drive, checked against its status. */
export type DriveState = Pick<DriveRow, 'scheduledAt' | 'startedAt' | 'completedAt'> & {
  status: string;
};
export type DriveChange = UpdateDriveDto & Partial<DriveState>;

/** The trade-in shown beside the vehicles; its own form is in Appraisals. */
export interface InterestTrade {
  appraisalId: string;
  reference: string | null;
  name: string;
  statusCode: string | null;
}

/** Everything the vehicles name by id, read once for all of them. */
export interface InterestLookups {
  inventory: Map<string, VehicleListItem>;
  files: StoredFile[];
  noteCounts: Map<string, number>;
  activityRecords: string[];
  nameOf: (id: string | null) => string;
  tradeIn: InterestTrade | null;
}
