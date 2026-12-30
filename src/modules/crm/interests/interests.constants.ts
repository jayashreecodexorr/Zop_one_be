export const INTERESTS_API = {
  TAG: 'CRM: vehicles of interest',
  LEAD: 'leads/:id/vehicle-interests',
  ONE: 'vehicle-interests/:id',
  DRIVES: 'vehicle-interests/:id/test-drives',
  DRIVE: 'test-drives/:id',
  ID: 'id',
  SUMMARY: {
    LIST: 'Vehicles of the lead with their drives, quotes, photos and counts, the primary first',
    CREATE: 'Add an inventory vehicle; one that is already on the lead is returned as it is',
    UPDATE: 'Status, interest level, feedback or primary; not_interested needs end_reason',
    DRIVE_CREATE:
      'Book a test drive, or record one that happened. A booked one joins the appointment of its day, or books it',
    DRIVE_UPDATE:
      'Start, complete, cancel or move a drive; completed needs its start and end. The appointment booked with it follows',
  },
} as const;

export const INTEREST_STATUSES = [
  'interested',
  'shortlisted',
  'test_drive_booked',
  'test_driven',
  'quoted',
  'not_interested',
  'vehicle_unavailable',
  'purchased',
] as const;
export const INTEREST_LEVELS = ['low', 'medium', 'high'] as const;
export const DRIVE_STATUSES = [
  'booked',
  'in_progress',
  'completed',
  'cancelled',
  'no_show',
] as const;
/** A drive moves the status of its vehicle only forward, from one of these. */
export const BEFORE_DRIVE = {
  booked: ['interested', 'shortlisted'],
  completed: ['interested', 'shortlisted', 'test_drive_booked'],
} as const;
