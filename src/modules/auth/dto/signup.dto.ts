import { z } from 'zod';
import { LIMITS } from '@common/constants';
import { passwordSchema } from '@common/utils/password.util';
import { emailSchema } from './login.dto';

export const signupSchema = z.strictObject({
  name: z.string().trim().min(1).max(LIMITS.NAME_MAX),
  email: emailSchema,
  password: passwordSchema,
});
