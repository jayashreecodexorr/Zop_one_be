import { z } from 'zod';
import { LIMITS } from '@common/constants';

export const locationSchema = z.strictObject({
  name: z.string().trim().min(1).max(LIMITS.NAME_MAX),
  /** A city from GET /cities, or a new one that is added to that list. */
  city: z.string().trim().min(1).max(LIMITS.NAME_MAX),
});
