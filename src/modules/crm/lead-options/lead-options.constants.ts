import { LeadOptionKind } from '@prisma/client';
import type { KnownOption } from './lead-options.types';

export const LEAD_OPTIONS_API = {
  TAG: 'CRM: lead options',
  ROUTE: 'leads/options',
  SUMMARY: {
    LIST: 'Every list of the lead screens as code and label, by the name of the list',
    ADD: 'Add an entry to a list of your dealership; one with the same name is returned as it is. parent_code: the source of a subsource or campaign, the make of a model',
  },
} as const;

/** The lists of the dealership; every other list is fixed. */
export const OPTION_KINDS = Object.values(LeadOptionKind);

/** The lists its people add to while they work; a purchase type is added in the database. */
export const ADDABLE_KINDS = OPTION_KINDS.filter((kind) => kind !== LeadOptionKind.purchase_type);

/** The list whose entries each entry of these lists belongs to. */
export const PARENT_KINDS: Readonly<Partial<Record<LeadOptionKind, LeadOptionKind>>> = {
  lead_subsource: 'lead_source',
  campaign: 'lead_source',
  vehicle_model: 'vehicle_make',
};

export const OPTION_LIMITS = {
  LABEL_MAX: 60,
  CODE_MAX: 120,
  /** Entries of one list; more is a mistake, and a longer list is slow to choose from. */
  LIST_MAX: 300,
} as const;

/**
 * Entries the CRM knows by code. The default ones come with a new dealership; the others are added
 * when something uses them, for example a CSV import with leads of Facebook.
 */
export const KNOWN_OPTIONS: Readonly<Record<LeadOptionKind, readonly KnownOption[]>> = {
  lead_source: [
    { code: 'website', label: 'Website', isDefault: true },
    { code: 'meta_ads', label: 'Meta Ads', isDefault: true },
    { code: 'google_ads', label: 'Google Ads', isDefault: true },
    { code: 'autotrader', label: 'AutoTrader', isDefault: true },
    { code: 'cargurus', label: 'CarGurus', isDefault: true },
    { code: 'referral', label: 'Referral', isDefault: true },
    { code: 'walk_in', label: 'Walk-in', isDefault: true },
    { code: 'phone_up', label: 'Phone', isDefault: true },
    { code: 'other', label: 'Other', isDefault: true },
  ],
  lead_subsource: [],
  campaign: [],
  inquiry_type: [
    { code: 'availability', label: 'Availability', isDefault: true },
    { code: 'price', label: 'Price', isDefault: true },
    { code: 'finance', label: 'Finance', isDefault: true },
    { code: 'trade', label: 'Trade-in', isDefault: true },
    { code: 'only_sell', label: 'Sell only', isDefault: true },
    { code: 'test_drive', label: 'Test drive', isDefault: true },
    { code: 'general', label: 'General', isDefault: true },
  ],
  lost_reason: [
    { code: 'bought_elsewhere', label: 'Bought elsewhere', isDefault: true },
    { code: 'price_too_high', label: 'Price too high', isDefault: true },
    { code: 'not_interested_anymore', label: 'Not interested anymore', isDefault: true },
    { code: 'no_response', label: 'No response', isDefault: true },
    { code: 'other', label: 'Other', isDefault: true },
  ],
  junk_reason: [
    { code: 'spam', label: 'Spam', isDefault: true },
    { code: 'wrong_number_or_email', label: 'Wrong number or email', isDefault: true },
    { code: 'test_lead', label: 'Test lead', isDefault: true },
    { code: 'duplicate', label: 'Duplicate', isDefault: true },
  ],
  document_type: [
    { code: 'drivers_license', label: "Driver's license", isDefault: true },
    { code: 'insurance', label: 'Proof of insurance', isDefault: true },
    { code: 'proof_of_income', label: 'Proof of income', isDefault: true },
    { code: 'trade_payoff', label: 'Trade payoff', isDefault: true },
    { code: 'job_letter', label: 'Job letter' },
    { code: 'bank_statement', label: 'Bank statement' },
    { code: 'credit_consent', label: 'Credit consent' },
    { code: 'identity_document', label: 'Identity document' },
    { code: 'other', label: 'Other' },
  ],
  purchase_type: [
    { code: 'cash', label: 'Cash', isDefault: true },
    { code: 'finance', label: 'Finance', isDefault: true },
    { code: 'undecided', label: 'Undecided', isDefault: true },
  ],
  vehicle_make: [],
  vehicle_model: [],
  vehicle_feature: [
    { code: 'leather', label: 'Leather', isDefault: true },
    { code: 'sunroof', label: 'Sunroof', isDefault: true },
    { code: 'navigation', label: 'Navigation', isDefault: true },
    { code: 'winter_tires', label: 'Winter tires', isDefault: true },
    { code: 'tow_package', label: 'Tow package', isDefault: true },
  ],
  product: [],
};
