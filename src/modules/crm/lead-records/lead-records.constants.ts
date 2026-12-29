export const LEAD_RECORDS_API = {
  TAG: 'CRM: inquiries, preferences and requested items',
  INQUIRIES: 'leads/:id/inquiries',
  PREFERENCES: 'leads/:id/vehicle-preferences',
  PREFERENCE: 'vehicle-preferences/:id',
  ITEMS: 'leads/:id/requested-items',
  ITEM: 'requested-items/:id',
  ID: 'id',
  SUMMARY: {
    INQUIRIES: 'Requests the customer sent, the latest first, each with its own source',
    ADD_INQUIRY:
      'Add an inquiry; the same store, source and external_id returns the one already saved',
    PREFERENCES: 'Vehicles the customer looks for before a stock unit is chosen',
    ADD_PREFERENCE: 'Add a preferred vehicle; a model needs its make',
    UPDATE_PREFERENCE: 'Change a preferred vehicle',
    DELETE_PREFERENCE: 'Remove a preferred vehicle',
    ITEMS: 'Requested documents; fulfilled counts received and verified, total leaves out waived',
    ADD_ITEM: 'Request a document from the customer',
    UPDATE_ITEM: 'Change the status or due date; rejected and waived need a reason',
  },
} as const;

export const INQUIRY_TYPES = [
  'availability',
  'price',
  'finance',
  'trade',
  'only_sell',
  'test_drive',
  'general',
] as const;
export const BODY_STYLES = [
  'sedan',
  'coupe',
  'hatchback',
  'suv',
  'truck',
  'van',
  'wagon',
  'convertible',
  'other',
] as const;
export const DOCUMENT_TYPES = [
  'drivers_license',
  'insurance',
  'proof_of_income',
  'trade_payoff',
  'job_letter',
  'bank_statement',
  'credit_consent',
  'identity_document',
  'other',
] as const;
export const REQUEST_STATUSES = [
  'requested',
  'received',
  'verified',
  'rejected',
  'waived',
] as const;
export const FULFILLED: readonly string[] = ['received', 'verified'];
export const YEAR_LIMITS = { MIN: 1900, MAX: 2100 } as const;
