import { ApiKeyScope } from '@prisma/client';
import { z } from 'zod';
import { LIMITS } from '@common/constants';
import { KEY_EXPIRY_DAYS } from '../api-keys.constants';

export const createApiKeySchema = z.strictObject({
  /** Who uses the key, for example "DMS production". */
  name: z.string().trim().min(1).max(LIMITS.API_KEY_NAME_MAX),
  scopes: z
    .array(z.enum(ApiKeyScope))
    .min(1)
    .transform((scopes) => [...new Set(scopes)]),
  /** A new key for a source that already sends inventory, so its mapping stays. */
  sourceId: z.uuid().optional(),
  /** null: the key never expires. */
  expiresInDays: z.union([z.literal(KEY_EXPIRY_DAYS[0]), z.literal(KEY_EXPIRY_DAYS[1])]).nullable(),
});
