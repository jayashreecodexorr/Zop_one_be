import type { Prisma } from '@prisma/client';
import type { TenantTx } from '@common/types/repository.types';
import type { Stamp } from '../records/records.types';
import { OPEN_TASKS, TASK_OF_ACTION } from './schedule.constants';
import { nextTaskOf } from './schedule-sync.util';
import { AUTO_ACTIONS } from '../lead-page/lead-page.constants';
import type { NextStep } from '../lead-page/lead-page.types';

const endTask = (
  tx: TenantTx,
  id: string,
  isDone: boolean,
  { updatedBy }: Stamp,
): Promise<Prisma.BatchPayload> =>
  tx.task.updateMany({
    where: { id },
    data: {
      status: isDone ? 'completed' : 'cancelled',
      completedAt: isDone ? new Date() : null,
      updatedBy,
      rowVersion: { increment: 1 },
    },
  });

/** The lead page sets one next action: the task before it is done or dropped, and the new one opens. */
export const replaceNextTask = async (
  tx: TenantTx,
  leadId: string,
  next: NextStep | null,
  isDone: boolean,
  stamp: Stamp,
): Promise<void> => {
  // A call the CRM adds again moves the open one, also when another task comes before it
  const same =
    next?.isAuto &&
    (await tx.task.findFirst({
      where: { leadId, title: next.title, status: { in: [...OPEN_TASKS] } },
    }));
  const current = same || (await nextTaskOf(tx, leadId));
  if (current && !isDone && next && current.title === next.title) {
    await tx.task.updateMany({
      where: { id: current.id },
      data: {
        dueAt: next.dueAt,
        taskType: TASK_OF_ACTION[next.type],
        updatedBy: stamp.updatedBy,
        rowVersion: { increment: 1 },
      },
    });
    return;
  }
  // A step the CRM adds leaves the task of the user open; an old confirm call ends
  const isEnded = isDone || !next?.isAuto || current?.title === AUTO_ACTIONS.CONFIRM;
  if (current && isEnded) {
    await endTask(tx, current.id, isDone, stamp);
  }
  if (next) {
    const lead = await tx.lead.findFirst({ where: { id: leadId } });
    const { type, title, dueAt } = next;
    const assignedTo = lead?.ownerId ?? stamp.createdBy;
    await tx.task.create({
      data: { ...stamp, leadId, title, dueAt, assignedTo, taskType: TASK_OF_ACTION[type] },
    });
  }
};
