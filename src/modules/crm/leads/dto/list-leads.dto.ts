import { z } from 'zod';
import { LIMITS } from '@common/constants';
import { paginationSchema } from '@common/types/pagination.types';
import {
  JOURNEY_STAGES,
  LEAD_SORTS,
  LEAD_SOURCES,
  LEAD_STATUSES,
  LEAD_TABS,
  FOLLOW_UPS,
  LEAD_TYPES,
} from '../leads.constants';

/** Every filter is in the query string; store_id narrows to one of your locations. */
export const listLeadsSchema = paginationSchema.extend({
  /** The leads page starts at 100 rows; more than 100 is refused, not cut. */
  limit: paginationSchema.shape.limit.unwrap().default(LIMITS.PAGE_SIZE_MAX),
  tab: z.enum(LEAD_TABS).default('all'),
  statusCode: z.enum(LEAD_STATUSES).optional(),
  owner: z.uuid().optional(),
  source: z.enum(LEAD_SOURCES).optional(),
  purchaseType: z.enum(LEAD_TYPES).optional(),
  journey: z.enum(JOURNEY_STAGES).optional(),
  followUp: z.enum(FOLLOW_UPS).optional(),
  /** Leads that want this vehicle, from the lead count of the inventory. */
  inventoryVehicleId: z.uuid().optional(),
  sort: z.enum(LEAD_SORTS).optional(),
  storeId: z.uuid().optional(),
});

export const leadStatsSchema = listLeadsSchema.pick({ storeId: true });
