export const CREDIT_API = {
  TAG: 'CRM: credit application',
  APPLICATION: 'leads/:id/credit-application',
  APPLICANTS: 'applicants',
  APPLICANT: 'applicants/:applicantId',
  REVEAL: 'applicants/:applicantId/reveal',
  DOCUMENTS: 'documents',
  DOCUMENT: 'documents/:documentId',
  NOTES: 'notes',
  LENDERS: 'lenders',
  LENDER: ':id',
  ID: 'id',
  APPLICANT_ID: 'applicantId',
  DOCUMENT_ID: 'documentId',
  SUMMARY: {
    GET: 'The credit application of the lead, or null. Without credit.viewSensitive only the status, decision and down payment',
    START: 'Start the application of the lead; when there is one already, that one is returned',
    UPDATE: 'Change the status, the decision of the lender and the required down payment',
    ADD: 'Add a co-applicant or co-signer',
    CHANGE: 'Change an applicant. addresses and employment replace the whole list',
    REMOVE: 'Remove a co-applicant or co-signer',
    REVEAL: 'The full SIN or licence number; every look is written to the activity',
    UPLOAD: 'Add a document (form field "file"), to the application or to one applicant',
    DELETE_FILE: 'Remove a document',
    NOTE: 'Add a finance note; only people with credit.viewSensitive see it',
    LENDERS: 'Active lenders of the dealership; all=true lists the inactive ones too',
    ADD_LENDER: 'Add a lender',
    SAVE_LENDER: 'Rename a lender, or make it active or inactive',
  },
} as const;

export const CREDIT_STATUSES = [
  'draft',
  'requested',
  'received',
  'in_review',
  'missing_information',
  'pre_qualified',
  'submitted',
  'conditional',
  'approved',
  'declined',
  'withdrawn',
  'expired',
] as const;
/** A lender has answered: its name and the date are needed. */
export const DECIDED: readonly string[] = ['conditional', 'approved', 'declined'];

export const CONDITIONS = [
  'down_payment',
  'proof_of_income',
  'job_letter',
  'statements',
  'co_signer',
  'other',
] as const;
export const PAYMENT_FREQUENCIES = ['weekly', 'bi_weekly', 'semi_monthly', 'monthly'] as const;
export const PAY_FREQUENCIES = [...PAYMENT_FREQUENCIES, 'annual', 'irregular'] as const;
export const CO_ROLES = ['co_applicant', 'co_signer'] as const;
export const PRIMARY = 'primary';
export const RELATIONSHIPS = [
  'spouse',
  'partner',
  'parent',
  'child',
  'sibling',
  'friend',
  'other',
] as const;
export const MARITAL_STATUSES = [
  'single',
  'married',
  'common_law',
  'separated',
  'divorced',
  'widowed',
  'other',
] as const;
export const RESIDENCY_STATUSES = [
  'citizen',
  'permanent_resident',
  'work_permit',
  'study_permit',
  'other',
] as const;
export const HOUSING_STATUSES = ['rent', 'own', 'mortgage', 'live_with_family', 'other'] as const;
export const ADDRESS_TYPES = ['current_home', 'previous_home', 'employer'] as const;
export const EMPLOYMENT_PERIODS = ['current', 'previous'] as const;
export const EMPLOYMENT_TYPES = [
  'full_time',
  'part_time',
  'contract',
  'seasonal',
  'self_employed',
  'retired',
  'unemployed',
  'other',
] as const;
/** People of these types work for nobody, so no employer name is asked. */
export const NO_EMPLOYER: readonly string[] = ['self_employed', 'retired', 'unemployed', 'other'];
export const INCOME_CHECKS = ['unverified', 'pending', 'verified', 'unable_to_verify'] as const;
export const CONSENT_STATUSES = [
  'not_requested',
  'requested',
  'granted',
  'declined',
  'revoked',
] as const;
export const CREDIT_RATINGS = ['excellent', 'good', 'fair', 'poor', 'unrated'] as const;
export const YES_NO_UNKNOWN = ['yes', 'no', 'unknown'] as const;
export const SENSITIVE_FIELDS = ['sin', 'licence_number'] as const;

export const CANADA = 'CA';
export const PROVINCES: readonly string[] = [
  'AB',
  'BC',
  'MB',
  'NB',
  'NL',
  'NS',
  'NT',
  'NU',
  'ON',
  'PE',
  'QC',
  'SK',
  'YT',
];
export const POSTAL_CODE = /^([A-Z]\d[A-Z])\s?(\d[A-Z]\d)$/;
export const SIN_DIGITS = /^\d{9}$/;

export const CREDIT_LIMITS = {
  NAME_MAX: 100,
  TERM_MAX: 120,
  MONTHS_MAX: 1200,
  SCORE_MAX: 900,
  ROWS_MAX: 10,
  LICENCE_MAX: 40,
  NOTE_MAX: 1000,
  /** Digits shown after the dots of a masked value. */
  SIN_SHOWN: 3,
  LICENCE_SHOWN: 4,
} as const;
export const MASK = '•••• ';
export const DEFAULT_CATEGORY = 'other_supporting_document';
export const MONTHS_IN_YEAR = 12;
