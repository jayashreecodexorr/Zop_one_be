import { z } from 'zod';
import { optionCode } from '../../lead-options/dto/lead-options.dto';
import { OPPORTUNITY_LIMITS, OPPORTUNITY_VIEWS } from '../opportunities.constants';

/** Every filter is in the query string; store_id narrows to one of your locations. */
export const boardSchema = z.object({
  view: z.enum(OPPORTUNITY_VIEWS).default('mine'),
  owner: z.uuid().optional(),
  sourceId: optionCode.optional(),
  /** Part of a vehicle name, for example "Civic". */
  vehicle: z.string().trim().min(1).max(OPPORTUNITY_LIMITS.VEHICLE_MAX).optional(),
  /** Only cards at least this many days in their stage. */
  minDays: z.coerce.number().int().min(0).max(OPPORTUNITY_LIMITS.MIN_DAYS_MAX).optional(),
  storeId: z.uuid().optional(),
});

export const lostSchema = boardSchema.pick({ storeId: true });
