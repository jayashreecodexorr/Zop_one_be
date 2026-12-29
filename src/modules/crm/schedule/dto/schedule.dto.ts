import { z } from 'zod';
import { LIMITS, MESSAGES } from '@common/constants';
import {
  day,
  hasChange,
  optionalText,
  requiredText,
  rowVersion,
  time,
} from '../../records/dto/fields.dto';
import {
  APPOINTMENT_STATUSES,
  APPOINTMENT_TYPES,
  DUE_GROUPS,
  SCHEDULE_LIMITS,
  TASK_STATUSES,
  TASK_TYPES,
  TASK_VIEWS,
} from '../schedule.constants';

const empty = { message: MESSAGES.DETAIL.UPDATE_EMPTY };
const title = requiredText(SCHEDULE_LIMITS.TITLE_MAX);

export const listTasksSchema = z.object({
  view: z.enum(TASK_VIEWS).default('mine'),
  taskType: z.enum(TASK_TYPES).optional(),
  assignedTo: z.uuid().optional(),
  due: z.enum(DUE_GROUPS).optional(),
  leadId: z.uuid().optional(),
  storeId: z.uuid().optional(),
});

export const createTaskSchema = z.strictObject({
  leadId: z.uuid(),
  title,
  taskType: z.enum(TASK_TYPES),
  assignedTo: z.uuid().optional(),
  dueAt: time,
});

export const updateTaskSchema = z
  .strictObject({
    title,
    taskType: z.enum(TASK_TYPES),
    assignedTo: z.uuid(),
    dueAt: time,
    status: z.enum(TASK_STATUSES),
    rowVersion,
  })
  .partial()
  .refine(hasChange, empty);

export const completeTaskSchema = z.strictObject({
  next: z
    .strictObject({ taskType: z.enum(TASK_TYPES), title, dueAt: time })
    .nullable()
    .default(null),
});

export const calendarSchema = z
  .object({
    from: day,
    to: day,
    hostId: z.uuid().optional(),
    appointmentType: z.enum(APPOINTMENT_TYPES).optional(),
    storeId: z.uuid().optional(),
  })
  .refine(
    ({ from, to }) =>
      to >= from && to.getTime() - from.getTime() <= SCHEDULE_LIMITS.RANGE_DAYS_MAX * LIMITS.DAY_MS,
    {
      message: MESSAGES.DETAIL.RANGE_INVALID,
      path: ['to'],
      // A wrong date is still text here
      when: ({ issues }) => issues.length === 0,
    },
  );

const appointmentFields = {
  appointmentType: z.enum(APPOINTMENT_TYPES),
  purpose: optionalText(),
  hostId: z.uuid().nullable(),
  startsAt: time,
  endsAt: time.nullable(),
};
export const createAppointmentSchema = z.strictObject({
  ...appointmentFields,
  purpose: appointmentFields.purpose.default(null),
  hostId: z.uuid().optional(),
  endsAt: appointmentFields.endsAt.default(null),
});
export const updateAppointmentSchema = z
  .strictObject({ ...appointmentFields, status: z.enum(APPOINTMENT_STATUSES), rowVersion })
  .partial()
  .refine(hasChange, empty);
