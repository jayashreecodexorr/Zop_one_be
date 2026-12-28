import { z } from 'zod';
import { LIMITS } from '@common/constants';
import { passwordSchema } from '@common/utils/password.util';

export const changePasswordSchema = z.strictObject({
  currentPassword: z.string().min(1).max(LIMITS.PASSWORD_MAX_BYTES),
  newPassword: passwordSchema,
});
