import type { Prisma } from '@prisma/client';
import type { TenantTx } from '@common/types/repository.types';
import type { Stamp } from '../records/records.types';
import { logActivity, reachMilestone } from '../records/records.util';
import type { AppointmentRef } from './schedule.types';

export const words = (code: string): string => code.replaceAll('_', ' ');

export const logAppointment = (
  tx: TenantTx,
  { id, leadId }: AppointmentRef,
  { dealerId, updatedBy }: Stamp,
  eventCode: string,
  text: string,
  changes: Record<string, (string | null)[]>,
): Promise<unknown> =>
  logActivity(tx, {
    dealerId,
    actorId: updatedBy,
    leadId,
    recordType: 'appointment',
    recordId: id,
    eventCode,
    summary: `Appointment: ${text}`,
    changes,
  });

/** Adds an appointment: the lead is not missed any more and its journey reaches Appt. */
export const addAppointment = async (
  tx: TenantTx,
  data: Omit<Prisma.AppointmentUncheckedCreateInput, keyof Stamp>,
  stamp: Stamp,
): Promise<string> => {
  const row = await tx.appointment.create({ data: { ...stamp, ...data } });
  await tx.lead.updateMany({ where: { id: row.leadId }, data: { isMissedAppointment: false } });
  await reachMilestone(tx, row.leadId, 'appointment', stamp.createdBy);
  await logAppointment(
    tx,
    row,
    stamp,
    'appointment_booked',
    `${words(row.appointmentType)} booked`,
    { startsAt: [null, row.startsAt.toISOString()] },
  );
  return row.id;
};
