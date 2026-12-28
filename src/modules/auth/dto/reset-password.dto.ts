import { z } from 'zod';
import { LIMITS } from '@common/constants';
import { passwordSchema } from '@common/utils/password.util';

export const resetPasswordSchema = z.strictObject({
  token: z.string().min(1).max(LIMITS.TOKEN_MAX),
  otp: z.string().regex(new RegExp(`^\\d{${LIMITS.OTP_LENGTH}}$`)),
  password: passwordSchema,
});
