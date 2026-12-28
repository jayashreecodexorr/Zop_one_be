import { z } from 'zod';
import { LIMITS } from '@common/constants';
import { passwordSchema } from '@common/utils/password.util';

export const inviteTokenSchema = z.string().min(1).max(LIMITS.TOKEN_MAX);

export const acceptInviteSchema = z.strictObject({
  token: inviteTokenSchema,
  password: passwordSchema.optional(),
  confirmPassword: z.string().max(LIMITS.PASSWORD_MAX_BYTES).optional(),
});
