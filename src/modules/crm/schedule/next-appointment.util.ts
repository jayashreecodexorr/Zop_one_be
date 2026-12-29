import type { TenantTx } from '@common/types/repository.types';
import type { BookedTime } from '../lead-page/lead-page.types';
import type { Stamp } from '../records/records.types';
import { nextAppointmentOf } from './schedule-sync.util';
import { typeOfPurpose } from './schedule.util';

/** Books the first appointment of a lead, or moves the booked one, from the lead page. */
export const saveNextAppointment = async (
  tx: TenantTx,
  leadId: string,
  { startsAt, purpose }: BookedTime,
  stamp: Stamp,
): Promise<void> => {
  const current = await nextAppointmentOf(tx, leadId);
  if (current) {
    await tx.appointment.updateMany({
      where: { id: current.id },
      data: {
        startsAt,
        purpose,
        endsAt: null,
        status: 'booked',
        updatedBy: stamp.updatedBy,
        rowVersion: { increment: 1 },
      },
    });
    await tx.testDrive.updateMany({
      where: { appointmentId: current.id, status: 'booked' },
      data: { scheduledAt: startsAt },
    });
    return;
  }
  const lead = await tx.lead.findFirst({ where: { id: leadId } });
  const hostId = lead?.ownerId ?? stamp.createdBy;
  const appointmentType = typeOfPurpose(purpose);
  await tx.appointment.create({
    data: { ...stamp, leadId, startsAt, purpose, hostId, appointmentType },
  });
};

/** A status of the lead page on the current appointment; a check-in also keeps its time. */
export const setNextAppointment = async (
  tx: TenantTx,
  leadId: string,
  status: string,
  { updatedBy }: Stamp,
): Promise<void> => {
  const current = await nextAppointmentOf(tx, leadId);
  if (!current) {
    return;
  }
  await tx.appointment.updateMany({
    where: { id: current.id },
    data: {
      status,
      ...(status === 'checked_in' ? { checkedInAt: new Date() } : {}),
      updatedBy,
      rowVersion: { increment: 1 },
    },
  });
  await endDrive(tx, current.id, status);
};

/** The booked drive of an appointment ends with it when the customer does not come. */
export const endDrive = async (
  tx: TenantTx,
  appointmentId: string,
  status: string,
): Promise<void> => {
  if (status === 'no_show' || status === 'cancelled') {
    await tx.testDrive.updateMany({
      where: { appointmentId, status: 'booked' },
      data: { status, rowVersion: { increment: 1 } },
    });
  }
};
