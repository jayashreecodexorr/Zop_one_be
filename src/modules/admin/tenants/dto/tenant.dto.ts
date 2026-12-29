import { z } from 'zod';
import { LIMITS, MESSAGES } from '@common/constants';
import { UPLOADS_CONFIG } from '@config/app.config';
import { locationSchema } from '@modules/admin/locations/dto/location.dto';
import { emailSchema } from '@modules/auth/dto/login.dto';

/** Body of create and edit. A dealership has one location and one owner login. */
export const tenantSchema = z.strictObject({
  name: z.string().trim().min(1).max(LIMITS.NAME_MAX),
  owner: z.strictObject({
    name: z.string().trim().min(1).max(LIMITS.NAME_MAX),
    /** Must not be the login of another dealership or of a super admin. */
    email: emailSchema,
    phone: z.string().trim().min(1).max(LIMITS.PHONE_MAX),
  }),
  /** From POST /admin/tenants/logo; null shows the initials. */
  logoUrl: z
    .url()
    .max(LIMITS.URL_MAX)
    .refine((url) => url.startsWith(UPLOADS_CONFIG.logoBaseUrl), MESSAGES.DETAIL.LOGO_URL_INVALID)
    .nullable(),
  /** On edit this changes the dealership's only location. */
  location: locationSchema,
});

/** sendInvite false makes the dealership active at once: the owner logs in with OWNER_PASSWORD. */
export const createTenantSchema = tenantSchema.extend({ sendInvite: z.boolean().default(true) });
