import { z } from 'zod';
import { LIMITS, MESSAGES } from '@common/constants';
import { LEAD_LIMITS, LEAD_SOURCES } from '../../leads/leads.constants';
import {
  day,
  hasChange,
  longText,
  optionalText,
  rowVersion,
  time,
} from '../../records/dto/fields.dto';
import {
  BODY_STYLES,
  DOCUMENT_TYPES,
  INQUIRY_TYPES,
  REQUEST_STATUSES,
  YEAR_LIMITS,
} from '../lead-records.constants';

const empty = { message: MESSAGES.DETAIL.UPDATE_EMPTY };

export const createInquirySchema = z.strictObject({
  receivedAt: time.default(() => new Date()),
  source: z.enum(LEAD_SOURCES),
  externalId: optionalText(LEAD_LIMITS.SOCIAL_ID_MAX).default(null),
  campaign: optionalText(LEAD_LIMITS.CAMPAIGN_MAX).default(null),
  vehicleInterestId: z.uuid().nullable().default(null),
  inquiryType: z.enum(INQUIRY_TYPES).nullable().default(null),
  message: longText.default(null),
  communicationId: z.uuid().nullable().default(null),
});

const preferenceFields = {
  modelYear: z.number().int().min(YEAR_LIMITS.MIN).max(YEAR_LIMITS.MAX).nullable(),
  make: optionalText(LIMITS.NAME_MAX),
  model: optionalText(LIMITS.NAME_MAX),
  bodyStyle: z.enum(BODY_STYLES).nullable(),
};
export const createPreferenceSchema = z
  .strictObject(preferenceFields)
  .partial()
  .refine((body) => Object.values(body).some((value) => !!value), empty);
export const updatePreferenceSchema = z
  .strictObject({ ...preferenceFields, rowVersion })
  .partial()
  .refine(hasChange, empty);

export const createItemSchema = z.strictObject({
  documentType: z.enum(DOCUMENT_TYPES),
  dueOn: day.nullable().default(null),
});
export const updateItemSchema = z
  .strictObject({
    status: z.enum(REQUEST_STATUSES),
    dueOn: day.nullable(),
    reason: optionalText(),
  })
  .partial()
  .refine(hasChange, empty);
