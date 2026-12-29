import { z } from 'zod';
import { ACTIVITY_LIMIT, RECORD_TYPES } from '../records.constants';

/** Query of the upload: what the file is linked to. record_id is not needed for the lead itself. */
export const uploadSchema = z.object({
  recordType: z.enum(RECORD_TYPES).default('lead'),
  recordId: z.uuid().optional(),
  category: z.string().trim().min(1),
  requestId: z.uuid().optional(),
  previousFileId: z.uuid().optional(),
});

export const recordFilterSchema = z.object({
  recordType: z.enum(RECORD_TYPES).optional(),
  recordId: z.uuid().optional(),
});

export const activitySchema = recordFilterSchema.extend({
  limit: z.coerce.number().int().min(1).max(ACTIVITY_LIMIT.MAX).default(ACTIVITY_LIMIT.DEFAULT),
});

export const fileLinkSchema = z.object({
  expires: z.coerce.number().int(),
  user: z.uuid(),
  signature: z.string().min(1),
});
