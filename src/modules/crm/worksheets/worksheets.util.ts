import type { Prisma } from '@prisma/client';
import type { ReceiptAmount } from '../receipts/receipts.types';
import { receivedFor } from '../receipts/receipts.util';
import { today, toDay } from '@common/utils/day.util';
import { omitKeys } from '@common/utils/object.util';
import { quoteTotals } from './quote-math.util';
import type { QuoteInput, VersionRow } from './worksheets.types';

const num = (value: Prisma.Decimal | null): number | null => value?.toNumber() ?? null;

/** The deposit is live on a draft; a presented version keeps the amount it was shown with. */
export const inputOf = (row: VersionRow, receipts: ReceiptAmount[]): QuoteInput => ({
  purchaseType: row.purchaseType,
  advertisedPrice: row.advertisedPrice.toNumber(),
  sellingPrice: row.sellingPrice.toNumber(),
  lines: row.lines.map((line) => ({ ...line, amount: num(line.amount) })),
  hasTrade: row.appraisalId !== null,
  tradeValue: num(row.tradeValue),
  payoffAmount: num(row.payoffAmount),
  taxRatePercent: num(row.taxRatePercent),
  hasTradeCredit: row.hasTradeCredit,
  licensing: row.licensing.toNumber(),
  downPayment: row.downPayment.toNumber(),
  depositReceived:
    num(row.depositReceived) ??
    receivedFor(receipts, row.worksheet.vehicleInterestId, row.purchaseType === 'finance'),
});

/** A version with its totals; the chosen payment option is also given flat, for the summary. */
export const toVersion = (
  row: VersionRow,
  receipts: ReceiptAmount[],
  nameOf: (id: string | null) => string,
) => {
  const input = inputOf(row, receipts);
  const totals = quoteTotals(input);
  const chosen = row.options.find(({ id }) => id === row.paymentOptionId);
  return {
    ...omitKeys(row, 'dealerId', 'updatedBy', 'worksheet', 'hasTradeCredit'),
    ...totals,
    worksheetNumber: row.worksheet.worksheetNumber,
    vehicleInterestId: row.worksheet.vehicleInterestId,
    dealId: row.worksheet.dealId,
    latestVersionId: row.worksheet.latestVersionId,
    depositReceived: input.depositReceived,
    lines: row.lines.map((line) => omitKeys(line, 'dealerId', 'worksheetVersionId', 'position')),
    options: row.options.map((option) => ({
      ...omitKeys(option, 'dealerId', 'worksheetVersionId', 'position'),
      isSelected: option.id === row.paymentOptionId,
    })),
    total: totals.amountFinanced ?? totals.netPrice,
    paymentAmount: chosen?.paymentAmount ?? null,
    paymentFrequency: chosen?.frequency ?? null,
    aprPercent: chosen?.ratePercent ?? null,
    termMonths: chosen?.termMonths ?? null,
    expiresOn: toDay(row.expiresOn),
    isExpired: !!row.expiresOn && row.expiresOn < today(),
    approvedBy: row.approvedBy && nameOf(row.approvedBy),
    createdBy: nameOf(row.createdBy),
  };
};
