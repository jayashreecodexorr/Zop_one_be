export const NOTES_API = {
  TAG: 'CRM: notes',
  ROUTE: 'leads/:id/notes',
  NOTE: ':noteId',
  ID: 'id',
  NOTE_ID: 'noteId',
  SUMMARY: {
    LIST: 'Notes of the lead, pinned first, then newest; record_type shows the notes of one kind of record. Credit notes need credit.viewSensitive',
    CREATE: 'Add a note to the lead or one of its records; a pinned one unpins the other',
    UPDATE: 'Pin or unpin a note; only the author can change its text',
  },
} as const;

/** Records a note can be about (dictionary page 29). */
export const NOTE_RECORDS = [
  'lead',
  'credit_application',
  'appraisal',
  'vehicle_interest',
  'worksheet_version',
  'test_drive',
] as const;
export const NOTE_LIMITS = { BODY_MAX: 1000, MENTIONS_MAX: 20 } as const;
