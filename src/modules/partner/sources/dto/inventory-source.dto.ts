import { InventoryRecordStatus } from '@prisma/client';
import { z } from 'zod';
import { LIMITS, MESSAGES } from '@common/constants';
import { paginationSchema } from '@common/types/pagination.types';
import { MAPPING_FIELDS, SOURCE_LIMITS } from '../inventory-sources.constants';

const mappingSchema = z
  .partialRecord(z.enum(MAPPING_FIELDS), z.string().trim().min(1).max(SOURCE_LIMITS.PATH_MAX))
  .refine((mapping) => new Set(Object.values(mapping)).size === Object.keys(mapping).length, {
    message: MESSAGES.DETAIL.MAPPING_TWICE,
  });

/** mapping replaces the whole earlier one; {} goes back to finding every field by its name. */
export const updateSourceSchema = z
  .strictObject({
    name: z.string().trim().min(1).max(LIMITS.API_KEY_NAME_MAX).optional(),
    mapping: mappingSchema.optional(),
  })
  .refine(({ name, mapping }) => name !== undefined || mapping !== undefined, {
    message: MESSAGES.DETAIL.UPDATE_EMPTY,
  });

export const listRecordsSchema = paginationSchema.extend({
  status: z.enum(InventoryRecordStatus).optional(),
});
