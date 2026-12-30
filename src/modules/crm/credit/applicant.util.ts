import { omitKeys } from '@common/utils/object.util';
import { today, toDay } from '@common/utils/day.util';
import { roundCents } from '../receipts/receipts.util';
import { DEFAULT_CATEGORY, MASK, MONTHS_IN_YEAR } from './credit.constants';
import type { StoredFile } from '../records/records.types';
import type { ApplicantRow } from './credit.types';

/** Full months from today to the expiry, at least 0; null while the expiry is not known. */
const monthsLeft = (expiry: Date | null): number | null => {
  if (!expiry) {
    return null;
  }
  const from = today();
  const months =
    (expiry.getUTCFullYear() - from.getUTCFullYear()) * MONTHS_IN_YEAR +
    (expiry.getUTCMonth() - from.getUTCMonth()) -
    (expiry.getUTCDate() < from.getUTCDate() ? 1 : 0);
  return Math.max(months, 0);
};

const isPast = (expiry: Date | null): boolean => !!expiry && expiry < today();
const masked = (last: string | null): string | null => last && `${MASK}${last}`;

/** Rows of a list without the columns only the database needs. */
const publicRow = <
  T extends ApplicantRow['addresses'][number] | ApplicantRow['employment'][number],
>(
  row: T,
) => omitKeys(row, 'dealerId', 'applicantId', 'createdBy', 'updatedBy', 'position');

/** What everyone who sees the lead may know of an applicant: the name and the role. */
const summaryOf = (row: ApplicantRow) => ({
  id: row.id,
  role: row.role,
  relationship: row.relationship,
  customerId: row.customerId,
  firstName: row.firstName,
  middleName: row.middleName,
  lastName: row.lastName,
  incomeVerification: row.incomeVerification,
  consentStatus: row.consentStatus,
});

/** The files of the applicant, each under its field of the dictionary. */
const filesOf = (id: string, documents: StoredFile[]) => {
  const files = documents.filter(({ recordId }) => recordId === id);
  const of = (category: string) => files.filter((file) => file.category === category);
  return {
    creditReports: of('credit_report'),
    incomeProof: of('proof_of_income'),
    jobLetters: of('job_letter'),
    bankStatements: of('bank_statement'),
    otherFiles: of(DEFAULT_CATEGORY),
  };
};

const detailOf = (row: ApplicantRow, documents: StoredFile[]) => {
  const gross = row.grossMonthlyIncome?.toNumber() ?? null;
  return {
    dateOfBirth: toDay(row.dateOfBirth),
    maritalStatus: row.maritalStatus,
    licenceNumber: masked(row.licenceLast),
    licenceProvince: row.licenceProvince,
    licenceExpiry: toDay(row.licenceExpiry),
    isLicenceExpired: isPast(row.licenceExpiry),
    sin: masked(row.sinLast),
    residencyStatus: row.residencyStatus,
    permitExpiry: toDay(row.permitExpiry),
    permitRemainingMonths: monthsLeft(row.permitExpiry),
    monthsInCountry: row.monthsInCountry,
    grossMonthlyIncome: gross,
    payFrequency: row.payFrequency,
    otherMonthlyIncome: row.otherMonthlyIncome,
    otherIncomeDescription: row.otherIncomeDescription,
    totalMonthlyIncome:
      gross === null ? null : roundCents(gross + (row.otherMonthlyIncome?.toNumber() ?? 0)),
    incomeComments: row.incomeComments,
    consentAt: row.consentAt,
    consentEvidence: row.consentEvidence,
    equifaxScore: row.equifaxScore,
    transunionScore: row.transunionScore,
    creditRating: row.creditRating,
    reportDate: toDay(row.reportDate),
    creditComments: row.creditComments,
    paystubsAvailable: row.paystubsAvailable,
    addresses: row.addresses.map((address) => publicRow(address)),
    employment: row.employment.map((job) => publicRow(job)),
    ...filesOf(row.id, documents),
  };
};

/** Without the credit permission every private field is null and the lists are empty. */
export const toApplicant = (row: ApplicantRow, documents: StoredFile[], canSeeCredit: boolean) => {
  const detail = detailOf(row, documents);
  const hidden = Object.fromEntries(
    Object.entries(detail).map(([key, value]) => [key, Array.isArray(value) ? [] : null]),
  );
  return { ...summaryOf(row), ...(canSeeCredit ? detail : hidden) };
};
