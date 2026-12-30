import type { Prisma } from '@prisma/client';
import type { z } from 'zod';
import type { LeadRef, Stamp } from '../records/records.types';
import type {
  calendarSchema,
  completeTaskSchema,
  createAppointmentSchema,
  createTaskSchema,
  listTasksSchema,
  updateAppointmentSchema,
  updateTaskSchema,
} from './dto/schedule.dto';
import type { DUE_GROUPS } from './schedule.constants';

export type ListTasksDto = z.infer<typeof listTasksSchema>;
export type CreateTaskDto = z.infer<typeof createTaskSchema>;
export type UpdateTaskDto = z.infer<typeof updateTaskSchema>;
export type CompleteTaskDto = z.infer<typeof completeTaskSchema>;
export type CalendarDto = z.infer<typeof calendarSchema>;
export type CreateAppointmentDto = z.infer<typeof createAppointmentSchema>;
export type UpdateAppointmentDto = z.infer<typeof updateAppointmentSchema>;

const PERSON = { select: { firstName: true, lastName: true } } as const;

export const TASK_INCLUDE = {
  lead: { select: { storeId: true, customer: PERSON } },
} satisfies Prisma.TaskInclude;
export type TaskRow = Prisma.TaskGetPayload<{ include: typeof TASK_INCLUDE }>;

export const APPOINTMENT_INCLUDE = {
  lead: {
    select: {
      storeId: true,
      customer: PERSON,
      vehicles: { where: { isPrimary: true }, select: { name: true }, take: 1 },
      testDrives: { where: { status: 'in_progress' }, select: { id: true }, take: 1 },
    },
  },
} satisfies Prisma.AppointmentInclude;
export type AppointmentRow = Prisma.AppointmentGetPayload<{ include: typeof APPOINTMENT_INCLUDE }>;

export type AppointmentRef = Pick<AppointmentRow, 'id' | 'leadId'>;

/** How an appointment or a drive that did not happen ends. */
export type AppointmentEnd = 'cancelled' | 'no_show';
export type DriveEnd = AppointmentEnd | 'completed';

/** A drive to put on an appointment; it has no id and no appointment while it is new. */
export interface DriveBooking {
  id?: string;
  leadId: string;
  appointmentId: string | null;
  at: Date;
}
export type LeadDrives = Prisma.TestDriveWhereInput & { leadId: string };
export type EndedDrive = Prisma.TestDriveGetPayload<{
  include: { interest: { select: { name: true } } };
}>;

export type DueGroup = (typeof DUE_GROUPS)[number];
export type TaskGroup = DueGroup | 'done';

export interface TaskItem {
  id: string;
  leadId: string;
  customer: string;
  taskType: string;
  title: string;
  dueAt: Date;
  isOverdue: boolean;
  status: string;
  assignedTo: string | null;
  assignedToName: string | null;
  completedAt: Date | null;
  rowVersion: number;
}

export interface TaskList {
  groups: Record<TaskGroup, TaskItem[]>;
  /** Open tasks; team is null without leads.viewAll. */
  tabs: { mine: number; team: number | null };
  completedThisWeek: number;
  /** Percent of the tasks done this week that were done in time; null when none was done. */
  onTimeRate: number | null;
}

export interface TaskScope {
  locationIds: string[];
  assignedTo?: string;
}

export type AppointmentState =
  | 'not_confirmed'
  | 'confirmed'
  | 'in_showroom'
  | 'on_test_drive'
  | 'left'
  | 'no_show'
  | 'cancelled';

export interface AppointmentItem {
  id: string;
  leadId: string;
  /** Deliveries of deals come from the DMS, which is not connected. */
  dealId: null;
  customer: string;
  vehicle: string;
  appointmentType: string;
  purpose: string | null;
  startsAt: Date;
  endsAt: Date | null;
  durationMinutes: number;
  hostId: string | null;
  hostName: string | null;
  status: string;
  state: AppointmentState;
  /** The time passed and nobody updated it. */
  isMissed: boolean;
  checkedInAt: Date | null;
  rowVersion: number;
}

export interface AppointmentTarget {
  lead: LeadRef;
  stamp: Stamp;
}

export interface TimeRange {
  gte: Date;
  lt: Date;
}
