import { z } from 'zod';
import { LIMITS, MESSAGES } from '@common/constants';
import { paginationSchema } from '@common/types/pagination.types';
import {
  INVENTORY_LIMITS,
  RANGE_FILTERS,
  VEHICLE_CONDITIONS,
  VEHICLE_SORTS,
  VEHICLE_STATUSES,
} from '../inventory.constants';

const upTo = (max: number) => z.coerce.number().int().min(0).max(max).optional();

/** Every filter is in the query string; ranges are whole numbers and both ends are included. */
export const listVehiclesSchema = paginationSchema
  .extend({
    search: z.string().trim().max(LIMITS.SEARCH_MAX).optional(),
    availability: z.enum(VEHICLE_STATUSES).optional(),
    /** true: in stock or in transit, not sold. */
    isAvailable: z.stringbool().optional(),
    condition: z.enum(VEHICLE_CONDITIONS).optional(),
    make: z.string().trim().min(1).max(LIMITS.NAME_MAX).optional(),
    minDays: upTo(INVENTORY_LIMITS.DAYS_MAX),
    maxDays: upTo(INVENTORY_LIMITS.DAYS_MAX),
    minPrice: upTo(INVENTORY_LIMITS.PRICE_MAX),
    maxPrice: upTo(INVENTORY_LIMITS.PRICE_MAX),
    minKm: upTo(INVENTORY_LIMITS.KILOMETRES_MAX),
    maxKm: upTo(INVENTORY_LIMITS.KILOMETRES_MAX),
    sort: z.enum(VEHICLE_SORTS).optional(),
  })
  .superRefine((query, ctx) => {
    for (const [min, max] of RANGE_FILTERS) {
      const low = query[min];
      const high = query[max];
      if (low !== undefined && high !== undefined && low > high) {
        ctx.addIssue({ code: 'custom', path: [min], message: MESSAGES.DETAIL.RANGE_INVALID });
      }
    }
  });
