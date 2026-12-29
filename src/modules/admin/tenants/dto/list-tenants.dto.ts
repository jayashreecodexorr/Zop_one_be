import { z } from 'zod';
import { TenantStatus } from '@prisma/client';
import { LIMITS } from '@common/constants';
import { paginationSchema } from '@common/types/pagination.types';
import { TENANT_ACTION } from '../tenants.constants';

export const listTenantsSchema = paginationSchema.extend({
  search: z.string().trim().min(1).max(LIMITS.SEARCH_MAX).optional(),
  status: z.enum(TenantStatus).optional(),
});

export const tenantStatusSchema = z.strictObject({
  action: z.enum(TENANT_ACTION),
});
