import { z } from 'zod';
import { LIMITS, MESSAGES } from '@common/constants';
import {
  hasChange,
  optionalText,
  phone,
  requiredText,
  rowVersion,
  time,
} from '../../records/dto/fields.dto';
import {
  CONTACT_CHANNELS,
  CONTACT_PREFERENCES,
  CUSTOMER_LIMITS,
  PREFERRED_CHANNELS,
} from '../customers.constants';

export const updateCustomerSchema = z
  .strictObject({
    firstName: requiredText(CUSTOMER_LIMITS.NAME_MAX),
    lastName: z.string().trim().max(CUSTOMER_LIMITS.NAME_MAX),
    phone,
    mobile: phone,
    email: z
      .email()
      .max(LIMITS.EMAIL_MAX)
      .toLowerCase()
      .or(z.literal(''))
      .transform((value) => value || null)
      .nullable(),
    preferredChannel: z.enum(PREFERRED_CHANNELS).nullable(),
    languageCode: optionalText(CUSTOMER_LIMITS.LANGUAGE_MAX),
    emailOptOut: z.boolean(),
    smsOptOut: z.boolean(),
    rowVersion,
  })
  .partial()
  .refine(hasChange, { message: MESSAGES.DETAIL.UPDATE_EMPTY });

export const createPreferenceSchema = z.strictObject({
  channel: z.enum(CONTACT_CHANNELS),
  preference: z.enum(CONTACT_PREFERENCES),
  effectiveAt: time.default(() => new Date()),
  evidenceRef: optionalText().default(null),
});
