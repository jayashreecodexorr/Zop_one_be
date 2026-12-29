import type { TenantTx } from '@common/types/repository.types';
import { AUTO_ACTIONS, CLOSED_STATUSES } from '../lead-page/lead-page.constants';
import { OPEN_TASKS, UNRESOLVED } from './schedule.constants';
import { actionOf } from './schedule.util';

const CLOSED: readonly string[] = CLOSED_STATUSES;

export const nextTaskOf = (tx: TenantTx, leadId: string) =>
  tx.task.findFirst({
    where: { leadId, status: { in: [...OPEN_TASKS] } },
    orderBy: [{ dueAt: 'asc' }, { createdAt: 'asc' }],
  });

export const nextAppointmentOf = (tx: TenantTx, leadId: string) =>
  tx.appointment.findFirst({
    where: { leadId, status: { in: [...UNRESOLVED] } },
    orderBy: [{ startsAt: 'asc' }, { createdAt: 'asc' }],
  });

/** The lead row shows its earliest open task and its earliest unresolved appointment. */
export const syncSchedule = async (tx: TenantTx, leadId: string): Promise<void> => {
  const lead = await tx.lead.findFirst({ where: { id: leadId } });
  const task = lead && !CLOSED.includes(lead.statusCode) ? await nextTaskOf(tx, leadId) : null;
  const appointment = await nextAppointmentOf(tx, leadId);
  await tx.lead.updateMany({
    where: { id: leadId },
    data: {
      nextActionType: task ? actionOf(task.taskType) : null,
      nextActionTitle: task?.title ?? null,
      nextActionDueAt: task?.dueAt ?? null,
      isNextActionForAppointment: !!appointment && task?.title === AUTO_ACTIONS.CONFIRM,
      appointmentAt: appointment?.startsAt ?? null,
      appointmentPurpose: appointment && (appointment.purpose ?? ''),
      isAppointmentConfirmed: !!appointment && appointment.status !== 'booked',
    },
  });
};
