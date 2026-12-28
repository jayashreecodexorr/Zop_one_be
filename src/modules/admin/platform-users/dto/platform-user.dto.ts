import { z } from 'zod';
import { MembershipStatus } from '@prisma/client';
import { LIMITS } from '@common/constants';
import { paginationSchema } from '@common/types/pagination.types';
import { emailSchema } from '@modules/auth/dto/login.dto';

export const listPlatformUsersSchema = paginationSchema.extend({
  search: z.string().trim().min(1).max(LIMITS.SEARCH_MAX).optional(),
});

export const createPlatformUserSchema = z.strictObject({
  name: z.string().trim().min(1).max(LIMITS.NAME_MAX),
  email: emailSchema,
});

export const platformUserStatusSchema = z.strictObject({
  status: z.enum([MembershipStatus.ACTIVE, MembershipStatus.INACTIVE]),
});
