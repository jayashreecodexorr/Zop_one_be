import { z } from 'zod';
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
import {
  CONDITIONS,
  CREDIT_LIMITS,
  CREDIT_STATUSES,
  PAYMENT_FREQUENCIES,
  SENSITIVE_FIELDS,
} from '../credit.constants';

const empty = { message: MESSAGES.DETAIL.UPDATE_EMPTY };

/** Body of PATCH /leads/:id/credit-application; the rules between fields are checked on the result. */
export const updateCreditSchema = z
  .strictObject({
    status: z.enum(CREDIT_STATUSES),
    applicationDate: day.nullable(),
    lenderId: z.uuid().nullable(),
    decisionDate: day.nullable(),
    approvedAmount: money.nullable(),
    interestRatePct: percent.nullable(),
    termMonths: count(CREDIT_LIMITS.TERM_MAX).min(1).nullable(),
    estimatedPayment: money.nullable(),
    paymentFrequency: z.enum(PAYMENT_FREQUENCIES).nullable(),
    conditions: z
      .array(z.enum(CONDITIONS))
      .max(CONDITIONS.length)
      .transform((values) => [...new Set(values)]),
    decisionNotes: longText,
    approvalExpiry: day.nullable(),
    downPaymentRequired: money.nullable(),
    rowVersion,
  })
  .partial()
  .refine(hasChange, empty);

export const revealSchema = z.strictObject({ field: z.enum(SENSITIVE_FIELDS) });

export const financeNoteSchema = z.strictObject({ body: requiredText(CREDIT_LIMITS.NOTE_MAX) });

/** Query of a document upload; without them it goes to the application as another document. */
export const creditDocumentSchema = z.object({
  applicantId: z.uuid().optional(),
  category: requiredText(LIMITS.CODE_MAX).optional(),
});

export const listLendersSchema = z.object({ all: z.stringbool().default(false) });

export const createLenderSchema = z.strictObject({ name: requiredText(LIMITS.NAME_MAX) });

export const updateLenderSchema = createLenderSchema
  .extend({ isActive: z.boolean() })
  .partial()
  .refine(hasChange, empty);
