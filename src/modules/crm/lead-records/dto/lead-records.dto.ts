import { z } from 'zod';
import { MESSAGES } from '@common/constants';
import { optionCode } from '../../lead-options/dto/lead-options.dto';
import { LEAD_LIMITS } from '../../leads/leads.constants';
import {
  day,
  hasChange,
  longText,
  optionalText,
  rowVersion,
  time,
} from '../../records/dto/fields.dto';
import { BODY_STYLES, REQUEST_STATUSES, YEAR_LIMITS } from '../lead-records.constants';

const empty = { message: MESSAGES.DETAIL.UPDATE_EMPTY };

export const createInquirySchema = z.strictObject({
  receivedAt: time.default(() => new Date()),
  sourceId: optionCode,
  externalId: optionalText(LEAD_LIMITS.SOCIAL_ID_MAX).default(null),
  campaignId: optionCode.nullable().default(null),
  vehicleInterestId: z.uuid().nullable().default(null),
  inquiryType: optionCode.nullable().default(null),
  message: longText.default(null),
  communicationId: z.uuid().nullable().default(null),
});

const preferenceFields = {
  modelYear: z.number().int().min(YEAR_LIMITS.MIN).max(YEAR_LIMITS.MAX).nullable(),
  makeId: optionCode.nullable(),
  modelId: optionCode.nullable(),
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
  documentType: optionCode,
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
