import type { Prisma } from '@prisma/client';
import type { z } from 'zod';
import type { LeadRef, Stamp } from '../records/records.types';
import type { createReceiptSchema, updateReceiptSchema } from './dto/receipt.dto';

export type CreateReceiptDto = z.infer<typeof createReceiptSchema>;
export type UpdateReceiptDto = z.infer<typeof updateReceiptSchema>;
export type ReceiptRow = Prisma.ReceiptGetPayload<object>;

/** The columns the totals are worked out from. */
export type ReceiptAmount = Pick<
  ReceiptRow,
  'id' | 'kind' | 'amount' | 'status' | 'countsAsDown' | 'originalReceiptId' | 'vehicleInterestId'
>;

export interface ReceiptList {
  items: ReceiptRow[];
  /** Verified payments less verified refunds. */
  verifiedTotal: number;
  /** The part of it that counts toward the required down payment. */
  downPaymentReceived: number;
}

export interface NewReceipt {
  lead: LeadRef;
  stamp: Stamp;
  dto: CreateReceiptDto;
}
