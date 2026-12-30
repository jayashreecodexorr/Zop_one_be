export const SCHEDULE_API = {
  TASKS_TAG: 'CRM: tasks',
  APPOINTMENTS_TAG: 'CRM: appointments',
  TASKS: 'tasks',
  TASK: ':id',
  COMPLETE: ':id/complete',
  APPOINTMENTS: 'appointments',
  APPOINTMENT: 'appointments/:id',
  LEAD_APPOINTMENTS: 'leads/:id/appointments',
  ID: 'id',
  SUMMARY: {
    TASKS:
      'Tasks by group. view=mine or team (team needs leads.viewAll); lead_id gives every task of that lead',
    TASK_CREATE: 'Add a task to a lead; assigned to the lead owner unless assigned_to is sent',
    TASK_UPDATE: 'Change, start, cancel or reopen a task',
    TASK_COMPLETE: 'Mark a task done; next becomes the next task of the customer',
    CALENDAR: 'Appointments from one day to another (both included) and the people who host them',
    LIST: 'Appointments of a lead, the latest first',
    CREATE: 'Book an appointment; the host is the lead owner unless host_id is sent',
    UPDATE:
      'Move, confirm, check in, complete, cancel or mark a no-show. A new start books it again and moves its test drive',
  },
} as const;

export const TASK_TYPES = [
  'call',
  'sms',
  'email',
  'follow_up',
  'collect_documents',
  'reschedule',
  'other',
] as const;
export const TASK_STATUSES = ['open', 'in_progress', 'completed', 'cancelled'] as const;
export const OPEN_TASKS: readonly string[] = ['open', 'in_progress'];
export const TASK_VIEWS = ['mine', 'team'] as const;
export const DUE_GROUPS = ['overdue', 'today', 'upcoming'] as const;

/** A next action of the lead page and the task type it is saved as. */
export const TASK_OF_ACTION = {
  call: 'call',
  message: 'sms',
  email: 'email',
  task: 'follow_up',
} as const;

export const APPOINTMENT_TYPES = [
  'showroom_visit',
  'test_drive',
  'appraisal',
  'finance',
  'delivery',
  'other',
] as const;
export const APPOINTMENT_STATUSES = [
  'booked',
  'confirmed',
  'checked_in',
  'completed',
  'no_show',
  'cancelled',
] as const;
/** The customer is still expected, or is here. */
export const UNRESOLVED: readonly string[] = ['booked', 'confirmed', 'checked_in'];

/** A drive that is still to come, or is happening. */
export const LIVE_DRIVES: readonly string[] = ['booked', 'in_progress'];
/** The appointment booked with a test drive. */
export const DRIVE_APPOINTMENT = {
  appointmentType: 'test_drive',
  purpose: 'Test Drive',
  isFromTestDrive: true,
} as const;

/** Words in the purpose of an appointment booked on the lead page, and the type they mean. */
export const PURPOSE_WORDS = [
  ['test_drive', 'drive'],
  ['appraisal', 'apprais'],
  ['finance', 'financ'],
  ['delivery', 'deliver'],
] as const;

export const SCHEDULE_LIMITS = {
  TITLE_MAX: 160,
  RANGE_DAYS_MAX: 92,
  /** Shown when an appointment has no end time. */
  DURATION_MINUTES: 60,
  WEEK_DAYS: 7,
} as const;
