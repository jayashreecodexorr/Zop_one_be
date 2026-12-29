import type { NextActionType } from '@prisma/client';
import { LIMITS } from '@common/constants';
import type { DayRange } from '@common/types/date.types';
import { fullName } from '../customers/customers.util';
import type { UserSummary } from '../leads/leads.types';
import { OPEN_TASKS, PURPOSE_WORDS, SCHEDULE_LIMITS, UNRESOLVED } from './schedule.constants';
import type {
  AppointmentItem,
  AppointmentRow,
  AppointmentState,
  TaskGroup,
  TaskItem,
  TaskRow,
} from './schedule.types';

const ACTION_OF: Readonly<Record<string, NextActionType>> = {
  call: 'call',
  sms: 'message',
  email: 'email',
};
export const actionOf = (taskType: string): NextActionType => ACTION_OF[taskType] ?? 'task';

export const typeOfPurpose = (purpose: string): string => {
  const text = purpose.toLowerCase();
  return PURPOSE_WORDS.find(([, word]) => text.includes(word))?.[0] ?? 'showroom_visit';
};

export const groupOf = ({ status, dueAt }: TaskRow, now: Date, today: DayRange): TaskGroup => {
  if (!OPEN_TASKS.includes(status)) {
    return 'done';
  }
  if (dueAt < now) {
    return 'overdue';
  }
  return dueAt < today.end ? 'today' : 'upcoming';
};

export const toTaskItem = (
  row: TaskRow,
  people: Map<string, UserSummary>,
  now: Date,
): TaskItem => ({
  id: row.id,
  leadId: row.leadId,
  customer: fullName(row.lead.customer),
  taskType: row.taskType,
  title: row.title,
  dueAt: row.dueAt,
  isOverdue: OPEN_TASKS.includes(row.status) && row.dueAt < now,
  status: row.status,
  assignedTo: row.assignedTo,
  assignedToName: (row.assignedTo && people.get(row.assignedTo)?.name) || null,
  completedAt: row.completedAt,
  rowVersion: row.rowVersion,
});

const STATES: Readonly<Record<string, AppointmentState>> = {
  booked: 'not_confirmed',
  confirmed: 'confirmed',
  checked_in: 'in_showroom',
  completed: 'left',
  no_show: 'no_show',
  cancelled: 'cancelled',
};

export const toAppointmentItem = (
  row: AppointmentRow,
  people: Map<string, UserSummary>,
  now: Date,
): AppointmentItem => {
  const { startsAt, endsAt, status, lead } = row;
  const isDriving = status === 'checked_in' && lead.testDrives.length > 0;
  return {
    id: row.id,
    leadId: row.leadId,
    dealId: null,
    customer: fullName(lead.customer),
    vehicle: lead.vehicles[0]?.name ?? '',
    appointmentType: row.appointmentType,
    purpose: row.purpose,
    startsAt,
    endsAt,
    durationMinutes: endsAt
      ? Math.round((endsAt.getTime() - startsAt.getTime()) / LIMITS.MINUTE_MS)
      : SCHEDULE_LIMITS.DURATION_MINUTES,
    hostId: row.hostId,
    hostName: (row.hostId && people.get(row.hostId)?.name) || null,
    status,
    state: isDriving ? 'on_test_drive' : (STATES[status] ?? 'not_confirmed'),
    isMissed: UNRESOLVED.includes(status) && status !== 'checked_in' && startsAt < now,
    checkedInAt: row.checkedInAt,
    rowVersion: row.rowVersion,
  };
};
