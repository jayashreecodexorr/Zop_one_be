import { roundCents } from '../receipts/receipts.util';
import { MONTHS_PER_YEAR, PAYMENTS_PER_YEAR, PERCENT } from './worksheets.constants';
import type {
  PaymentSchedule,
  PaymentTerms,
  QuoteInput,
  QuoteLine,
  QuoteTotals,
} from './worksheets.types';

const sumOf = (lines: QuoteLine[], matches: (line: QuoteLine) => boolean): number =>
  roundCents(
    lines
      .filter((line) => line.isSelected && matches(line))
      .reduce((sum, { amount }) => sum + (amount ?? 0), 0),
  );

/** The totals of pages 24 and 25. Tax: the profile's rate on the price and the taxable lines. */
export const quoteTotals = (input: QuoteInput): QuoteTotals => {
  const { sellingPrice, licensing, downPayment, depositReceived, tradeValue, payoffAmount } = input;
  const productTotal = sumOf(input.lines, ({ chargeType }) => chargeType === 'product');
  const feeTotal = sumOf(input.lines, ({ chargeType }) => chargeType === 'other_fees');
  const subtotal = roundCents(sellingPrice + productTotal + feeTotal);
  const taxable = sellingPrice + sumOf(input.lines, ({ taxCode }) => taxCode === 'taxable');
  const rate = (input.taxRatePercent ?? 0) / PERCENT;
  const credited = input.hasTrade && input.hasTradeCredit ? Math.min(tradeValue ?? 0, taxable) : 0;
  const taxTotal = roundCents((taxable - credited) * rate);
  const purchaseTotal = roundCents(subtotal + taxTotal + licensing);
  const equityOfTrade =
    tradeValue === null || payoffAmount === null ? null : roundCents(tradeValue - payoffAmount);
  const tradeEquity = input.hasTrade ? equityOfTrade : 0;
  const netPrice = tradeEquity === null ? null : roundCents(purchaseTotal - tradeEquity);
  const isFinance = input.purchaseType === 'finance';
  const cashDue = netPrice === null ? null : roundCents(netPrice - depositReceived);
  return {
    discount: roundCents(input.advertisedPrice - sellingPrice),
    productTotal,
    feeTotal,
    subtotal,
    taxTotal,
    tradeTaxCredit: roundCents(credited * rate),
    purchaseTotal,
    tradeEquity,
    netPrice,
    amountFinanced: isFinance && netPrice !== null ? roundCents(netPrice - downPayment) : null,
    balanceDue: isFinance ? roundCents(downPayment - depositReceived) : cashDue,
  };
};

/**
 * Equal payments at the end of each period; the annual rate is split over the payments of a year. The
 * last payment takes the cents that rounding left.
 */
export const paymentSchedule = (
  principal: number,
  { ratePercent, termMonths, frequency }: PaymentTerms,
): PaymentSchedule => {
  const perYear = PAYMENTS_PER_YEAR[frequency];
  const paymentCount = Math.max(Math.round((termMonths * perYear) / MONTHS_PER_YEAR), 1);
  const rate = ratePercent / PERCENT / perYear;
  const exact = rate
    ? (principal * rate) / (1 - Math.pow(1 + rate, -paymentCount))
    : principal / paymentCount;
  const paymentAmount = roundCents(exact);
  let balance = principal;
  for (let paid = 1; paid < paymentCount; paid += 1) {
    balance = roundCents(balance + balance * rate - paymentAmount);
  }
  const finalPayment = roundCents(balance + balance * rate);
  const totalPayments = roundCents(paymentAmount * (paymentCount - 1) + finalPayment);
  return {
    principal,
    paymentCount,
    paymentAmount,
    finalPayment,
    totalPayments,
    borrowingCost: roundCents(totalPayments - principal),
  };
};
