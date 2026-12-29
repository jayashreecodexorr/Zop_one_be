export const RECORDS_API = {
  TAG: 'CRM: files and activity',
  LEAD_FILES: 'leads/:id/attachments',
  LEAD_ACTIVITY: 'leads/:id/activity',
  FILES: 'attachments',
  FILE: 'attachments/:id',
  FILE_CONTENT: 'attachments/:id/file',
  ID: 'id',
  SUMMARY: {
    LIST: 'Files of a lead and of its records; credit, applicant and receipt files need credit.viewSensitive',
    UPLOAD:
      'Upload one private file (form field "file", 10 MB, PDF/PNG/JPG/WebP) to the lead or one of its records',
    DELETE: 'Remove a file',
    OPEN: 'The file itself; url of an attachment is this link, signed for 15 minutes',
    ACTIVITY: 'What happened on the lead and its records, newest first; filter by record',
  },
} as const;

/** Records of a lead that files, notes and activity can link to. */
export const RECORD_TYPES = [
  'lead',
  'applicant',
  'credit_application',
  'appraisal',
  'appraisal_lien',
  'vehicle_interest',
  'worksheet_version',
  'test_drive',
  'communication',
  'receipt',
] as const;

/** Files and notes of these records are for people with credit.viewSensitive. */
export const RESTRICTED_RECORDS: readonly string[] = ['applicant', 'credit_application', 'receipt'];

const CREDIT_FILES = [
  'proof_of_income',
  'job_letter',
  'bank_statement',
  'credit_consent',
  'credit_report',
  'other_supporting_document',
] as const;
const VEHICLE_FILES = [
  'vehicle_photo',
  'test_drive_document',
  'presented_quote',
  'accepted_quote',
  'other_vehicle_document',
] as const;
const APPRAISAL_FILES = [
  'ownership_document',
  'lien_payoff_statement',
  'carfax_report',
  'inspection_report',
  'vehicle_photo',
  'damage_photo',
  'other_appraisal_document',
] as const;

/** Document categories per record (dictionary page 33). */
export const CATEGORIES_OF: Readonly<Record<(typeof RECORD_TYPES)[number], readonly string[]>> = {
  lead: ['drivers_license', 'insurance', 'identity_document', 'other_customer_document'],
  applicant: CREDIT_FILES,
  credit_application: CREDIT_FILES,
  appraisal: APPRAISAL_FILES,
  appraisal_lien: APPRAISAL_FILES,
  vehicle_interest: VEHICLE_FILES,
  worksheet_version: VEHICLE_FILES,
  test_drive: VEHICLE_FILES,
  communication: ['message_attachment', 'call_recording'],
  receipt: ['deposit_receipt', 'down_payment_receipt', 'refund_confirmation'],
};

/** Accepted files, told by their first bytes and never by their name. */
export const FILE_SIGNATURES = [
  { mimeType: 'application/pdf', parts: [{ offset: 0, bytes: Buffer.from('%PDF-') }] },
  { mimeType: 'image/png', parts: [{ offset: 0, bytes: Buffer.from('89504e470d0a1a0a', 'hex') }] },
  { mimeType: 'image/jpeg', parts: [{ offset: 0, bytes: Buffer.from('ffd8ff', 'hex') }] },
  {
    mimeType: 'image/webp',
    parts: [
      { offset: 0, bytes: Buffer.from('RIFF') },
      { offset: 8, bytes: Buffer.from('WEBP') },
    ],
  },
] as const;
export const FILE_FIELD = 'file';
export const IMAGE_PREFIX = 'image/';

export const ACTIVITY_LIMIT = { DEFAULT: 50, MAX: 200 } as const;
/** Shown as the person of an entry that nobody made by hand. */
export const SYSTEM_NAME = 'System';

/** Sales milestones: the lead column that keeps the first time, and the journey stage it opens. */
export const MILESTONES = {
  contacted: 'firstContactAt',
  appointment: 'firstBookingAt',
  visit: 'firstVisitAt',
  test_drive: 'firstDriveAt',
  numbers: 'firstQuoteAt',
  sold: 'soldAt',
} as const;
