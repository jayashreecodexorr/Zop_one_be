import { today, toDay } from '@common/utils/day.util';
import { roundCents } from '../receipts/receipts.util';
import { toApplicant } from './applicant.util';
import { PRIMARY } from './credit.constants';
import { downPaymentStatus } from './credit-rules.util';
import type { ApplicationRow, CreditExtras } from './credit.types';

/** The application as the API sends it; the primary applicant first. */
export const toApplication = (
  { applicants, lender, ...row }: ApplicationRow,
  { received, updatedBy, documents, notes, canSeeCredit }: CreditExtras,
) => {
  const required = row.downPaymentRequired?.toNumber() ?? null;
  const ordered = [...applicants].sort(
    (a, b) => Number(b.role === PRIMARY) - Number(a.role === PRIMARY),
  );
  return {
    id: row.id,
    leadId: row.leadId,
    status: row.status,
    applicationDate: toDay(row.applicationDate),
    lenderId: row.lenderId,
    lenderName: lender?.name ?? null,
    decisionDate: toDay(row.decisionDate),
    approvedAmount: row.approvedAmount,
    interestRatePct: row.interestRatePct,
    termMonths: row.termMonths,
    estimatedPayment: row.estimatedPayment,
    paymentFrequency: row.paymentFrequency,
    conditions: row.conditions,
    decisionNotes: canSeeCredit ? row.decisionNotes : null,
    approvalExpiry: toDay(row.approvalExpiry),
    isApprovalExpired: !!row.approvalExpiry && row.approvalExpiry < today(),
    applicants: ordered.map((applicant) => toApplicant(applicant, documents, canSeeCredit)),
    downPaymentRequired: required,
    downPaymentReceived: received,
    downPaymentStatus: downPaymentStatus(required, received),
    downPaymentOutstanding: required === null ? null : roundCents(Math.max(required - received, 0)),
    documents: canSeeCredit ? documents : [],
    notes: canSeeCredit ? notes : [],
    canSeeDetails: canSeeCredit,
    updatedAt: row.updatedAt,
    updatedBy,
    rowVersion: row.rowVersion,
  };
};
