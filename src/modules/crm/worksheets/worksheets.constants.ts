export const WORKSHEETS_API = {
  TAG: 'CRM: worksheets and quotes',
  INTEREST: 'vehicle-interests/:id/worksheets',
  ONE: 'worksheets/:id',
  VERSIONS: 'worksheets/:id/versions',
  CONVERT: 'worksheets/:id/convert',
  VERSION: 'worksheet-versions/:id',
  STATUS: 'worksheet-versions/:id/status',
  TAX_PROFILES: 'tax-profiles',
  TAX_PROFILE: ':id',
  ID: 'id',
  SUMMARY: {
    LIST: 'Quotes of one vehicle of interest: every version, the newest first',
    CREATE:
      'Start a worksheet with version 1; price, purchase type and credit come from the records',
    GET: 'Every version of one worksheet, the newest first',
    REVISE: 'A new draft copied from the latest version; the one before keeps its numbers',
    CONVERT: 'Save the DMS deal of the accepted version; a retry returns the deal saved first',
    UPDATE: 'Change a draft. lines and options replace the list; the totals are worked out again',
    STATUS:
      'Send for approval, approve (quotes.approve), present, negotiate, accept, decline or expire',
    TAX_LIST: 'Active tax profiles; all=true lists the inactive ones too',
    TAX_CREATE: 'Add a tax profile',
    TAX_UPDATE: 'Change a tax profile; saved quotes keep the rate they were made with',
  },
} as const;

export const PURCHASE_TYPES = ['cash', 'finance'] as const;
export const CHARGE_TYPES = ['product', 'other_fees'] as const;
export const PRODUCT_CATEGORIES = [
  'basic_safety',
  'essential_package',
  'extended_warranty',
  'gap',
  'anti_theft',
  'rust_protection',
  'tire_protection',
] as const;
export const TAX_CODES = ['taxable', 'exempt'] as const;
export const TERMS_SOURCES = ['estimate', 'lender_decision'] as const;
export const FREQUENCIES = ['weekly', 'bi_weekly', 'semi_monthly', 'monthly'] as const;
export const PAYMENTS_PER_YEAR: Readonly<Record<(typeof FREQUENCIES)[number], number>> = {
  weekly: 52,
  bi_weekly: 26,
  semi_monthly: 24,
  monthly: 12,
};
/** How payments are worked out: equal payments, rounded to the cent, the last one takes the rest. */
export const CALCULATION_PROFILES = ['standard'] as const;
export const MONTHS_PER_YEAR = 12;
export const PERCENT = 100;

/** Statuses a person can set, and from which ones. Converted and superseded follow from other actions. */
export const STATUS_FROM = {
  draft: ['pending_approval'],
  pending_approval: ['draft'],
  approved: ['pending_approval'],
  presented: ['draft', 'approved'],
  negotiating: ['presented'],
  accepted: ['presented', 'negotiating'],
  declined: ['presented', 'negotiating'],
  expired: ['approved', 'presented', 'negotiating'],
} as const;
/** A new version takes the place of a version in one of these statuses. */
export const REPLACED_STATUSES: readonly string[] = [
  'pending_approval',
  'approved',
  'presented',
  'negotiating',
  'accepted',
];

export const WORKSHEET_LIMITS = {
  LINES_MAX: 50,
  OPTIONS_MAX: 10,
  TERM_MAX: 120,
  DEAL_MAX: 128,
} as const;
