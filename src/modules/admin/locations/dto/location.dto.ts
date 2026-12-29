import { z } from 'zod';
import { LIMITS, MESSAGES } from '@common/constants';
import { POSTAL_CODE } from '../locations.constants';

export const locationSchema = z.strictObject({
  name: z.string().trim().min(1).max(LIMITS.NAME_MAX),
  streetAddress: z.string().trim().min(1).max(LIMITS.NAME_MAX),
  /** A city from GET /cities, or a new one that is added to that list. */
  city: z.string().trim().min(1).max(LIMITS.NAME_MAX),
  country: z.string().trim().min(1).max(LIMITS.NAME_MAX),
  postalCode: z
    .string()
    .trim()
    .toUpperCase()
    .regex(POSTAL_CODE, MESSAGES.DETAIL.POSTAL_CODE_INVALID),
});
