import { z } from 'zod';
import { LIMITS } from '@common/constants';
import { IMPORT_LIMITS, IMPORT_TYPES } from '../imports.constants';

export const importTypeSchema = z.enum(IMPORT_TYPES);

/** A column of the file (its heading) and the field it fills, or skip. */
const columnSchema = z.strictObject({
  source: z.string().max(LIMITS.NAME_MAX),
  field: z.string().max(LIMITS.NAME_MAX),
});

/** Body of POST /imports/validate and POST /imports. */
export const importMappingSchema = z.strictObject({
  type: importTypeSchema,
  fileId: z.uuid(),
  mapping: z.array(columnSchema).min(1).max(IMPORT_LIMITS.COLUMNS_MAX),
  /** Leads only: where the new leads go. Needed when the user has more than one location. */
  storeId: z.uuid().optional(),
});
