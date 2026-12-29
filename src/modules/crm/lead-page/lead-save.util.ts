import type { Prisma } from '@prisma/client';
import type { TenantTx } from '@common/types/repository.types';
import type { Stamp } from '../records/records.types';
import { saveNextAppointment, setNextAppointment } from '../schedule/next-appointment.util';
import { replaceNextTask } from '../schedule/next-task.util';
import { syncSchedule } from '../schedule/schedule-sync.util';
import type { LeadChangeSet } from './lead-page.types';

const words = (code: string | null | undefined): string => (code ?? '').replaceAll('_', ' ');

/** A log entry of the lead as an activity entry. Notes stay out of the activity. */
export const toActivity = (
  { type, event, detail, status, fromStatus, stage, ...log }: Prisma.LeadLogCreateManyInput,
  dealerId: string,
): Prisma.ActivityCreateManyInput[] => {
  if (type === 'note_pinned') {
    return [];
  }
  const text = event ? [words(event), detail] : [`lead ${type}`, words(status ?? stage)];
  const entry = {
    dealerId,
    leadId: log.leadId,
    actorId: log.actorId,
    recordType: 'lead',
    recordId: log.leadId,
    eventCode: event ?? `lead_${type}`,
    occurredAt: log.createdAt ?? new Date(),
    summary: text.filter(Boolean).join(': '),
  };
  return [status ? { ...entry, changes: { statusCode: [fromStatus ?? null, status] } } : entry];
};

/** The task and appointment of the change, then the lead row that shows the next ones. */
export const saveSchedule = async (
  tx: TenantTx,
  leadId: string,
  { logs, nextStep, appointment }: LeadChangeSet,
  stamp: Stamp,
): Promise<void> => {
  if (nextStep !== undefined) {
    const isDone = logs.some(({ event }) => event === 'action_done');
    await replaceNextTask(tx, leadId, nextStep, isDone, stamp);
  }
  if (typeof appointment === 'string') {
    await setNextAppointment(tx, leadId, appointment, stamp);
  } else if (appointment) {
    await saveNextAppointment(tx, leadId, appointment, stamp);
  }
  await syncSchedule(tx, leadId);
};

export const isEmptySet = (set: LeadChangeSet): boolean => {
  const { data, logs, extra, nextStep, appointment } = set;
  const isPlain = nextStep === undefined && appointment === undefined;
  return isPlain && !Object.keys(data).length && !logs.length && !extra.length;
};
