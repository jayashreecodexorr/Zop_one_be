import { MESSAGES } from '@common/constants';
import { invalid } from '../records/records.util';
import { DECIDED, PRIMARY } from './credit.constants';
import type {
  ApplicantRow,
  ApplicantState,
  ApplicationRow,
  CreditState,
  DownPaymentStatus,
  UpdateApplicantDto,
  UpdateCreditDto,
} from './credit.types';

const { DETAIL } = MESSAGES;

const throwFirst = (rules: readonly (readonly [unknown, string])[]): void => {
  const broken = rules.find(([isBroken]) => isBroken);
  if (broken) {
    throw invalid(broken[1]);
  }
};

/** A field that was sent wins over the saved one, also when it is sent as null. */
export const creditStateOf = (row: ApplicationRow, dto: UpdateCreditDto): CreditState => {
  const next = { ...row, ...dto };
  return {
    status: next.status,
    conditions: next.conditions,
    lenderId: next.lenderId,
    paymentFrequency: next.paymentFrequency,
    decisionNotes: next.decisionNotes,
    decisionDate: next.decisionDate,
    approvalExpiry: next.approvalExpiry,
    hasAmount: next.approvedAmount !== null,
    hasPayment: next.estimatedPayment !== null,
    hasDownPayment: Number(next.downPaymentRequired ?? 0) > 0,
  };
};

/** The rules of page 12: what a decision, an approval and a condition need. */
export const assertCredit = (next: CreditState): void => {
  const { status, conditions, decisionDate, approvalExpiry } = next;
  throwFirst([
    [status === 'submitted' && !next.lenderId, DETAIL.CREDIT_LENDER],
    [DECIDED.includes(status) && !(next.lenderId && decisionDate), DETAIL.CREDIT_DECISION],
    [status === 'approved' && !next.hasAmount, DETAIL.CREDIT_AMOUNT],
    [status === 'conditional' && !conditions.length, DETAIL.CREDIT_CONDITION],
    [conditions.includes('other') && !next.decisionNotes, DETAIL.CREDIT_OTHER],
    [conditions.includes('down_payment') && !next.hasDownPayment, DETAIL.CREDIT_DOWN_PAYMENT],
    [next.hasPayment && !next.paymentFrequency, DETAIL.CREDIT_FREQUENCY],
    [approvalExpiry && decisionDate && approvalExpiry < decisionDate, DETAIL.CREDIT_EXPIRY],
  ]);
};

export const applicantStateOf = (
  row: Partial<ApplicantRow> & Pick<ApplicantRow, 'role'>,
  dto: UpdateApplicantDto,
): ApplicantState => {
  const next = { ...row, ...dto };
  return {
    role: next.role,
    relationship: next.relationship ?? null,
    otherIncomeDescription: next.otherIncomeDescription ?? null,
    licenceNumber: next.licenceNumber ?? null,
    licenceExpiry: next.licenceExpiry ?? null,
    consentStatus: next.consentStatus ?? '',
    consentEvidenceId: next.consentEvidenceId ?? null,
    equifaxScore: next.equifaxScore ?? null,
    transunionScore: next.transunionScore ?? null,
    reportDate: next.reportDate ?? null,
    hasOtherIncome: Number(next.otherMonthlyIncome ?? 0) > 0,
  };
};

export const assertApplicant = (next: ApplicantState): void => {
  const hasScore = next.equifaxScore !== null || next.transunionScore !== null;
  throwFirst([
    [next.role !== PRIMARY && !next.relationship, DETAIL.RELATIONSHIP_MISSING],
    [next.hasOtherIncome && !next.otherIncomeDescription, DETAIL.OTHER_INCOME],
    [next.licenceNumber && !next.licenceExpiry, DETAIL.LICENCE_EXPIRY],
    [next.consentStatus === 'granted' && !next.consentEvidenceId, DETAIL.CONSENT_EVIDENCE],
    [hasScore && !next.reportDate, DETAIL.REPORT_DATE],
  ]);
};

/** The first rule that matches, in the order of page 13. */
export const downPaymentStatus = (required: number | null, received: number): DownPaymentStatus => {
  if (required === null) {
    return 'unknown';
  }
  if (required === 0) {
    return 'not_required';
  }
  if (received <= 0) {
    return 'pending';
  }
  return received < required ? 'partial' : 'complete';
};
