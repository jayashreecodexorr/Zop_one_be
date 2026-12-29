export const APPRAISALS_API = {
  TAG: 'CRM: appraisals',
  LEAD: 'leads/:id/appraisals',
  ONE: 'appraisals/:id',
  OFFERS: 'appraisals/:id/offers',
  OFFER: 'appraisals/:id/offers/:offerId',
  PHOTOS: 'appraisals/:id/photos',
  DOCUMENTS: 'appraisals/:id/documents',
  DOCUMENT: 'appraisals/:id/documents/:documentId',
  NOTES: 'appraisals/:id/notes',
  ID: 'id',
  OFFER_ID: 'offerId',
  DOCUMENT_ID: 'documentId',
  SUMMARY: {
    LIST: 'Appraisals of the lead, one per customer vehicle, the oldest first',
    CREATE: 'Add an appraisal; it starts at New Request with you as the appraiser',
    UPDATE: 'Change an appraisal; liens replaces the list, a row with its id is kept',
    OFFER: 'Present an amount. An accepted offer accepts the appraisal and declines the one before',
    RESPONSE: 'The answer of the customer to an offer',
    PHOTO: 'Add a photo (form field "file")',
    DOCUMENT:
      'Add a document (form field "file"); an inspection, CARFAX or ownership document becomes the one of the appraisal',
    DELETE_FILE: 'Remove a document or photo',
    NOTE: 'Add an appraisal note',
  },
} as const;

export const APPRAISAL_STATUSES = [
  'new_request',
  'contacted',
  'appraised',
  'offer_given',
  'negotiating',
  'accepted',
  'lost_price_low',
  'lost_sold_elsewhere',
  'no_response',
] as const;
export const APPRAISAL_TYPES = ['trade', 'only_sell'] as const;
export const TRANSMISSIONS = [
  'automatic',
  'manual',
  'cvt',
  'dual_clutch',
  'single_speed',
  'other',
  'unknown',
] as const;
export const DRIVETRAINS = ['fwd', 'rwd', 'awd', '4wd', 'other', 'unknown'] as const;
export const FUEL_TYPES = [
  'gasoline',
  'diesel',
  'hybrid',
  'plug_in_hybrid',
  'electric',
  'other',
  'unknown',
] as const;
export const CONDITIONS = ['excellent', 'good', 'fair', 'poor', 'uninspected'] as const;
export const ACCIDENT_HISTORIES = [
  'unknown',
  'none_reported',
  'reported',
  'multiple_reported',
] as const;
export const OWNERSHIP_STATUSES = [
  'owned_outright',
  'financed',
  'leased',
  'other',
  'unknown',
] as const;
export const LIEN_CHECKS = ['pending', 'verified', 'disputed', 'no_lien'] as const;
export const OFFER_STAGES = ['initial', 'revised', 'final'] as const;
export const OFFER_RESPONSES = [
  'pending',
  'countered',
  'accepted',
  'declined',
  'no_response',
] as const;
export const PHOTO_VIEWS = [
  'front',
  'driver_side',
  'passenger_side',
  'back',
  'dash',
  'interior',
  'damage',
] as const;

/** A document of these categories is linked on the appraisal itself. */
export const LINKED_DOCUMENTS: Readonly<
  Record<string, 'ownershipDocumentId' | 'inspectionReportId' | 'carfaxDocumentId'>
> = {
  ownership_document: 'ownershipDocumentId',
  inspection_report: 'inspectionReportId',
  carfax_report: 'carfaxDocumentId',
};
export const DEFAULT_DOCUMENT = 'other_appraisal_document';

export const APPRAISAL_LIMITS = {
  VIN_MAX: 20,
  YEAR_MIN: 1900,
  YEAR_MAX: 2100,
  KM_MAX: 9_999_999,
  SEATS_MAX: 100,
  KEYS_MAX: 50,
  FEATURES_MAX: 50,
  LIENS_MAX: 10,
  NOTE_MAX: 1000,
} as const;
