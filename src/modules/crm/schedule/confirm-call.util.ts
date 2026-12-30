import type { TenantTx } from '@common/types/repository.types';
import { LIMITS } from '@common/constants';
import { AUTO_ACTIONS } from '../lead-page/lead-page.constants';
import type { Stamp } from '../records/records.types';
import { OPEN_TASKS } from './schedule.constants';
import { nextAppointmentOf } from './schedule-sync.util';

/** The call to confirm the next appointment: a day before it, or now when it is sooner; none without one. */
export const syncConfirmCall = async (
  tx: TenantTx,
  leadId: string,
  stamp: Stamp,
): Promise<void> => {
  const { updatedBy } = stamp;
  const where = { leadId, title: AUTO_ACTIONS.CONFIRM, status: { in: [...OPEN_TASKS] } };
  const next = await nextAppointmentOf(tx, leadId);
  if (next?.status !== 'booked') {
    await tx.task.updateMany({
      where,
      data: { status: 'cancelled', updatedBy, rowVersion: { increment: 1 } },
    });
    return;
  }
  const dueAt = new Date(Math.max(Date.now(), next.startsAt.getTime() - LIMITS.DAY_MS));
  const { count } = await tx.task.updateMany({
    where,
    data: { dueAt, updatedBy, rowVersion: { increment: 1 } },
  });
  if (!count) {
    const lead = await tx.lead.findFirst({ where: { id: leadId } });
    const assignedTo = lead?.ownerId ?? stamp.createdBy;
    const task = { leadId, title: AUTO_ACTIONS.CONFIRM, dueAt, assignedTo, taskType: 'call' };
    await tx.task.create({ data: { ...stamp, ...task } });
  }
};
