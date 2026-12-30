import { z } from 'zod';
import { LIMITS } from '@common/constants';
import { paginationSchema } from '@common/types/pagination.types';
import { optionCode } from '../../lead-options/dto/lead-options.dto';
import { LEAD_SORTS, LEAD_STATUSES, LEAD_TABS, FOLLOW_UPS } from '../leads.constants';

/** Every filter is in the query string; store_id narrows to one of your locations. */
export const listLeadsSchema = paginationSchema.extend({
  /** The leads page starts at 100 rows; more than 100 is refused, not cut. */
  limit: paginationSchema.shape.limit.unwrap().default(LIMITS.PAGE_SIZE_MAX),
  tab: z.enum(LEAD_TABS).default('all'),
  statusCode: z.enum(LEAD_STATUSES).optional(),
  /** Any person of the team of the lead, not only the owner. */
  owner: z.uuid().optional(),
  sourceId: optionCode.optional(),
  purchaseType: optionCode.optional(),
  /** A step of the journey of the dealership. */
  journey: optionCode.optional(),
  followUp: z.enum(FOLLOW_UPS).optional(),
  /** Leads that want this vehicle, from the lead count of the inventory. */
  inventoryVehicleId: z.uuid().optional(),
  sort: z.enum(LEAD_SORTS).optional(),
  storeId: z.uuid().optional(),
});

export const leadStatsSchema = listLeadsSchema.pick({ storeId: true });
