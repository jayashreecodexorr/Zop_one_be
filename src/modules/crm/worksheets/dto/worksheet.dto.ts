import { z } from 'zod';
import { optionCode } from '../../lead-options/dto/lead-options.dto';
import { LIMITS, MESSAGES } from '@common/constants';
import {
  count,
  day,
  hasChange,
  longText,
  money,
  percent,
  requiredText,
  rowVersion,
} from '../../records/dto/fields.dto';
import * as options from '../worksheets.constants';

const { WORKSHEET_LIMITS } = options;
const empty = { message: MESSAGES.DETAIL.UPDATE_EMPTY };

const lineSchema = z
  .strictObject({
    chargeType: z.enum(options.CHARGE_TYPES),
    category: z.enum(options.PRODUCT_CATEGORIES).nullable().default(null),
    /** An entry of the product list; null for a fee typed for this quote. */
    productId: optionCode.nullable().default(null),
    label: requiredText(),
    isSelected: z.boolean().default(false),
    amount: money.nullable().default(null),
    taxCode: z.enum(options.TAX_CODES).nullable().default(null),
  })
  .refine(
    ({ chargeType, category, isSelected, amount, taxCode }) =>
      (chargeType === 'other_fees' || category) && (!isSelected || (amount !== null && taxCode)),
    { message: MESSAGES.DETAIL.QUOTE_LINE },
  );

const optionSchema = z.strictObject({
  lenderId: z.uuid().nullable().default(null),
  termsSource: z.enum(options.TERMS_SOURCES).default('estimate'),
  ratePercent: percent,
  termMonths: count(WORKSHEET_LIMITS.TERM_MAX).min(1),
  frequency: z.enum(options.FREQUENCIES),
  calculationProfileId: z.enum(options.CALCULATION_PROFILES).default('standard'),
});

const versionFields = z
  .strictObject({
    purchaseType: z.enum(options.PURCHASE_TYPES),
    sellingPrice: money,
    appraisalId: z.uuid().nullable(),
    taxProfileId: z.uuid().nullable(),
    licensing: money,
    downPayment: money,
    expiresOn: day.nullable(),
    lines: z.array(lineSchema).max(WORKSHEET_LIMITS.LINES_MAX),
    options: z.array(optionSchema).max(WORKSHEET_LIMITS.OPTIONS_MAX),
    /** Place of the chosen payment option in options, from 0. */
    selectedOption: count(WORKSHEET_LIMITS.OPTIONS_MAX).nullable(),
  })
  .partial();

export const createWorksheetSchema = versionFields;
export const updateVersionSchema = versionFields.extend({ rowVersion }).refine(hasChange, empty);

export const versionStatusSchema = z.strictObject({
  status: z.enum(Object.keys(options.STATUS_FROM) as (keyof typeof options.STATUS_FROM)[]),
  responseNotes: longText.optional(),
});

export const convertSchema = z.strictObject({ dealId: requiredText(WORKSHEET_LIMITS.DEAL_MAX) });

export const createTaxProfileSchema = z.strictObject({
  name: requiredText(LIMITS.NAME_MAX),
  ratePercent: percent,
  hasTradeCredit: z.boolean().default(true),
});
export const updateTaxProfileSchema = z
  .strictObject({
    ...createTaxProfileSchema.shape,
    hasTradeCredit: z.boolean(),
    isActive: z.boolean(),
  })
  .partial()
  .refine(hasChange, empty);
export const listTaxProfilesSchema = z.object({ all: z.stringbool().default(false) });
