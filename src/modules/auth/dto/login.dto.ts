import { z } from 'zod';
import { LIMITS } from '@common/constants';

export const emailSchema = z.email().max(LIMITS.EMAIL_MAX).toLowerCase();

export const loginSchema = z.strictObject({
  email: emailSchema,
  password: z.string().min(1).max(LIMITS.PASSWORD_MAX_BYTES),
});
