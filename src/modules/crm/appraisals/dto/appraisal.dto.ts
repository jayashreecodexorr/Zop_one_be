import { z } from 'zod';
import { optionCode } from '../../lead-options/dto/lead-options.dto';
import { LIMITS, MESSAGES } from '@common/constants';
import {
  count,
  day,
  hasChange,
  longText,
  money,
  optionalText,
  requiredText,
  rowVersion,
} from '../../records/dto/fields.dto';
import * as options from '../appraisals.constants';

const { APPRAISAL_LIMITS } = options;
const CENT = 0.01;
const code = <T extends string>(values: readonly [T, ...T[]]) => z.enum(values).nullable();
const amount = money.nullable();

const lienSchema = z.strictObject({
  id: z.uuid().optional(),
  ownershipStatus: z.enum(options.OWNERSHIP_STATUSES),
  registeredOwner: optionalText().default(null),
  lenderName: optionalText().default(null),
  loanBalance: amount.default(null),
  payoffAmount: amount.default(null),
  payoffValidUntil: day.nullable().default(null),
  verificationStatus: z.enum(options.LIEN_CHECKS).default('pending'),
  payoffStatementId: z.uuid().nullable().default(null),
});

const appraisalFields = z.strictObject({
  typeCode: code(options.APPRAISAL_TYPES),
  sourceId: optionCode.nullable(),
  appraiserId: z.uuid().nullable(),
  appraisalDate: day.nullable(),
  message: longText,
  vin: optionalText(APPRAISAL_LIMITS.VIN_MAX).transform((value) => value?.toUpperCase() ?? null),
  year: count(APPRAISAL_LIMITS.YEAR_MAX).min(APPRAISAL_LIMITS.YEAR_MIN).nullable(),
  make: optionalText(),
  model: optionalText(),
  trim: optionalText(),
  odometerKm: count(APPRAISAL_LIMITS.KM_MAX).nullable(),
  transmission: code(options.TRANSMISSIONS),
  drivetrain: code(options.DRIVETRAINS),
  fuelType: code(options.FUEL_TYPES),
  seats: count(APPRAISAL_LIMITS.SEATS_MAX).min(1).nullable(),
  exteriorColour: optionalText(),
  interiorColour: optionalText(),
  keyCount: count(APPRAISAL_LIMITS.KEYS_MAX).nullable(),
  featureIds: z.array(optionCode).max(APPRAISAL_LIMITS.FEATURES_MAX),
  carfaxReport: z
    .url({ protocol: /^https$/ })
    .max(LIMITS.URL_MAX)
    .nullable(),
  mechanicalCondition: code(options.CONDITIONS),
  interiorCondition: code(options.CONDITIONS),
  exteriorCondition: code(options.CONDITIONS),
  tireCondition: longText,
  brakeCondition: longText,
  warningLights: longText,
  paintedRepaired: longText,
  accidentHistory: code(options.ACCIDENT_HISTORIES),
  reconItems: longText,
  expectedPrice: amount,
  marketLow: amount,
  marketHigh: amount,
  wholesaleValue: amount,
  retailPotential: amount,
  reconEstimate: amount,
  approvedValue: amount,
});

export const createAppraisalSchema = appraisalFields.partial();

export const updateAppraisalSchema = appraisalFields
  .extend({
    statusCode: code(options.APPRAISAL_STATUSES),
    liens: z.array(lienSchema).max(APPRAISAL_LIMITS.LIENS_MAX),
    rowVersion,
  })
  .partial()
  .refine(hasChange, { message: MESSAGES.DETAIL.UPDATE_EMPTY });

export const createOfferSchema = z.strictObject({
  stage: z.enum(options.OFFER_STAGES),
  amount: money.min(CENT),
  expiresOn: day.nullable().default(null),
  response: z.enum(options.OFFER_RESPONSES).default('pending'),
  comments: longText.default(null),
});

/** The amount presented never changes; a new amount is a new offer. */
export const updateOfferSchema = z
  .strictObject({ response: z.enum(options.OFFER_RESPONSES), comments: longText })
  .partial()
  .refine(hasChange, { message: MESSAGES.DETAIL.UPDATE_EMPTY });

export const appraisalPhotoSchema = z.object({
  viewCode: z.enum(options.PHOTO_VIEWS).default('front'),
});

export const appraisalDocumentSchema = z.object({
  category: requiredText(LIMITS.CODE_MAX).default(options.DEFAULT_DOCUMENT),
});

export const appraisalNoteSchema = z.strictObject({
  body: requiredText(APPRAISAL_LIMITS.NOTE_MAX),
});
