import { z } from 'zod';
import { MESSAGES } from '@common/constants';
import {
  count,
  day,
  hasChange,
  longText,
  money,
  optionalText,
  pastDay,
  phone,
  requiredText,
} from '../../records/dto/fields.dto';
import * as options from '../credit.constants';

const { CREDIT_LIMITS, CANADA } = options;
const months = count(CREDIT_LIMITS.MONTHS_MAX);
const code = <T extends string>(values: readonly [T, ...T[]]) => z.enum(values).nullable();

/** Canada: a known province and an "A1A 1A1" postal code; other countries keep their own format. */
const place = z
  .strictObject({
    countryCode: z.string().length(CANADA.length).toUpperCase().default(CANADA),
    streetAddress: requiredText(),
    unitNumber: optionalText().default(null),
    city: requiredText(),
    province: optionalText().default(null),
    postalCode: optionalText().default(null),
  })
  .transform((value) => {
    if (value.countryCode !== CANADA) {
      return value;
    }
    const [, first = '', last = ''] =
      options.POSTAL_CODE.exec(value.postalCode?.toUpperCase() ?? '') ?? [];
    return {
      ...value,
      province: value.province?.toUpperCase() ?? null,
      postalCode: first && `${first} ${last}`,
    };
  })
  .refine(
    ({ countryCode, province }) =>
      countryCode !== CANADA || options.PROVINCES.includes(province ?? ''),
    {
      message: MESSAGES.DETAIL.PROVINCE,
      path: ['province'],
    },
  )
  .refine(({ countryCode, postalCode }) => countryCode !== CANADA || postalCode, {
    message: MESSAGES.DETAIL.POSTAL_CODE,
    path: ['postalCode'],
  });

/** A home of the applicant. The employer address comes with its job. */
const homeSchema = z
  .strictObject({
    id: z.uuid().optional(),
    addressType: z.enum(['current_home', 'previous_home']),
    durationMonths: months,
    place,
    /** Of the current home only; the monthly cost is zero for no payment and null when unknown. */
    housingStatus: code(options.HOUSING_STATUSES).default(null),
    landlordName: optionalText().default(null),
    monthlyHousingPayment: money.nullable().default(null),
  })
  .refine(({ addressType, housingStatus }) => addressType !== 'current_home' || housingStatus, {
    message: MESSAGES.DETAIL.HOUSING_STATUS,
    path: ['housingStatus'],
  });

const jobSchema = z
  .strictObject({
    id: z.uuid().optional(),
    period: z.enum(options.EMPLOYMENT_PERIODS),
    employerName: optionalText().default(null),
    occupation: optionalText().default(null),
    employmentType: z.enum(options.EMPLOYMENT_TYPES),
    durationMonths: months.nullable().default(null),
    employerPhone: phone.default(null),
    employerAddress: place.nullable().default(null),
  })
  .refine(
    ({ employerName, employmentType }) =>
      employerName ?? options.NO_EMPLOYER.includes(employmentType),
    { message: MESSAGES.DETAIL.EMPLOYER_NAME, path: ['employerName'] },
  );

const applicantFields = z.strictObject({
  relationship: code(options.RELATIONSHIPS),
  customerId: z.uuid().nullable(),
  firstName: requiredText(CREDIT_LIMITS.NAME_MAX),
  middleName: optionalText(CREDIT_LIMITS.NAME_MAX),
  lastName: requiredText(CREDIT_LIMITS.NAME_MAX),
  dateOfBirth: pastDay.nullable(),
  maritalStatus: code(options.MARITAL_STATUSES),
  licenceNumber: optionalText(CREDIT_LIMITS.LICENCE_MAX),
  licenceProvince: optionalText(),
  licenceExpiry: day.nullable(),
  /** Nine digits, with or without spaces; empty removes it. */
  sin: z
    .string()
    .transform((value) => value.replace(/[\s-]/g, '') || null)
    .refine((value) => !value || options.SIN_DIGITS.test(value), MESSAGES.DETAIL.SIN_INVALID)
    .nullable(),
  residencyStatus: code(options.RESIDENCY_STATUSES),
  permitExpiry: day.nullable(),
  monthsInCountry: months.nullable(),
  grossMonthlyIncome: money.nullable(),
  payFrequency: code(options.PAY_FREQUENCIES),
  otherMonthlyIncome: money.nullable(),
  otherIncomeDescription: optionalText(),
  incomeVerification: z.enum(options.INCOME_CHECKS),
  incomeComments: longText,
  consentStatus: z.enum(options.CONSENT_STATUSES),
  consentEvidence: z.uuid().nullable(),
  equifaxScore: count(CREDIT_LIMITS.SCORE_MAX).nullable(),
  transunionScore: count(CREDIT_LIMITS.SCORE_MAX).nullable(),
  creditRating: code(options.CREDIT_RATINGS),
  reportDate: pastDay.nullable(),
  creditComments: longText,
  paystubsAvailable: code(options.YES_NO_UNKNOWN),
  addresses: z.array(homeSchema).max(CREDIT_LIMITS.ROWS_MAX),
  employment: z.array(jobSchema).max(CREDIT_LIMITS.ROWS_MAX),
});

/** Body of POST .../applicants: a co-applicant or co-signer; the primary comes with the application. */
export const createApplicantSchema = applicantFields.partial().extend({
  role: z.enum(options.CO_ROLES).default('co_applicant'),
  relationship: z.enum(options.RELATIONSHIPS, MESSAGES.DETAIL.RELATIONSHIP_MISSING),
  firstName: applicantFields.shape.firstName,
  lastName: applicantFields.shape.lastName,
});

export const updateApplicantSchema = applicantFields
  .extend({ role: z.enum(options.CO_ROLES) })
  .partial()
  .refine(hasChange, { message: MESSAGES.DETAIL.UPDATE_EMPTY });
