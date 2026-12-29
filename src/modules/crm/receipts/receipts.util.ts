import type { ReceiptAmount } from './receipts.types';

const CENTS = 100;
/** Adds money without the rounding errors of decimal fractions. */
export const roundCents = (amount: number): number => Math.round(amount * CENTS) / CENTS;

/** Verified payments less verified refunds of the ones that match; a refund follows its original. */
const netOf = (receipts: ReceiptAmount[], matches: (receipt: ReceiptAmount) => boolean): number => {
  const byId = new Map(receipts.map((receipt) => [receipt.id, receipt]));
  const total = receipts
    .filter(({ status }) => status === 'verified')
    .reduce((sum, receipt) => {
      const isRefund = receipt.kind === 'refund';
      const payment = isRefund ? byId.get(receipt.originalReceiptId ?? '') : receipt;
      if (!payment || !matches(payment)) {
        return sum;
      }
      return sum + receipt.amount.toNumber() * (isRefund ? -1 : 1);
    }, 0);
  return roundCents(total);
};

export const verifiedTotal = (receipts: ReceiptAmount[]): number => netOf(receipts, () => true);

export const downPaymentReceived = (receipts: ReceiptAmount[]): number =>
  netOf(receipts, ({ countsAsDown }) => countsAsDown);

/** Funds for one vehicle of interest; a finance quote counts only the part credited to cash down. */
export const receivedFor = (
  receipts: ReceiptAmount[],
  vehicleInterestId: string,
  isDownOnly: boolean,
): number =>
  netOf(
    receipts,
    (receipt) =>
      receipt.vehicleInterestId === vehicleInterestId && (!isDownOnly || receipt.countsAsDown),
  );
