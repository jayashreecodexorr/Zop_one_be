import { z } from 'zod';
import { MESSAGES } from '@common/constants';
import {
  hasChange,
  longText,
  money,
  requiredText,
  rowVersion,
  time,
} from '../../records/dto/fields.dto';
import { RECEIPT_KINDS, RECEIPT_SOURCES, RECEIPT_STATUSES } from '../receipts.constants';

const REF_MAX = 128;
const CENT = 0.01;

/** A down payment always counts toward the required funds; a deposit only when counts_as_down says so. */
export const createReceiptSchema = z
  .strictObject({
    externalRef: requiredText(REF_MAX),
    source: z.enum(RECEIPT_SOURCES),
    kind: z.enum(RECEIPT_KINDS),
    amount: money.min(CENT),
    status: z.enum(['pending', 'verified']).default('pending'),
    countsAsDown: z.boolean().default(false),
    vehicleInterestId: z.uuid().nullable().default(null),
    originalReceiptId: z.uuid().nullable().default(null),
    paidAt: time,
    allocationNote: longText.default(null),
  })
  .refine(({ kind, originalReceiptId }) => (kind === 'refund') === (originalReceiptId !== null), {
    message: MESSAGES.DETAIL.REFUND_ORIGINAL,
    path: ['originalReceiptId'],
  });

export const updateReceiptSchema = z
  .strictObject({
    status: z.enum(RECEIPT_STATUSES),
    countsAsDown: z.boolean(),
    vehicleInterestId: z.uuid().nullable(),
    proofId: z.uuid().nullable(),
    allocationNote: longText,
    rowVersion,
  })
  .partial()
  .refine(hasChange, { message: MESSAGES.DETAIL.UPDATE_EMPTY });
