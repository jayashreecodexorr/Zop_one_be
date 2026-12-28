import { z } from 'zod';

export { loginSchema as linkAccountSchema } from '@modules/auth/dto/login.dto';

/** A linked user, or the origin user to switch back. */
export const switchAccountSchema = z.strictObject({ userId: z.uuid() });
