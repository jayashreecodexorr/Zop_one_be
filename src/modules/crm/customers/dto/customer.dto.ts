import { z } from 'zod';
import { LIMITS, MESSAGES } from '@common/constants';
import { paginationSchema } from '@common/types/pagination.types';
import { isPhone } from '@common/utils/phone.util';
import { CUSTOMER_FILTERS, CUSTOMER_SORTS } from '../customers.constants';

export const phoneSchema = z
  .string()
  .trim()
  .max(LIMITS.PHONE_MAX)
  .refine(isPhone, MESSAGES.DETAIL.PHONE_INVALID);

export const listCustomersSchema = paginationSchema.extend({
  filter: z.enum(CUSTOMER_FILTERS).default('all'),
  sort: z.enum(CUSTOMER_SORTS).default('last_activity'),
});
