import type { TenantTx } from '@common/types/repository.types';
import type { BookedTime } from '../lead-page/lead-page.types';
import type { Stamp } from '../records/records.types';
import { endDrives } from './end-drives.util';
import type { AppointmentRef } from './schedule.types';
import { nextAppointmentOf } from './schedule-sync.util';

/** Books the first appointment of a lead, or moves the booked one, from the lead page. */
export const saveNextAppointment = async (
  tx: TenantTx,
  leadId: string,
  { startsAt, endsAt, purpose, appointmentType, hostId }: BookedTime,
  stamp: Stamp,
): Promise<void> => {
  const current = await nextAppointmentOf(tx, leadId);
  if (current) {
    await tx.appointment.updateMany({
      where: { id: current.id },
      data: {
        startsAt,
        endsAt,
        purpose,
        hostId,
        // Another type makes it an appointment of its own
        ...(appointmentType === current.appointmentType
          ? {}
          : { appointmentType, isFromTestDrive: false }),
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
  const booked = { startsAt, endsAt, purpose, appointmentType };
  await tx.appointment.create({
    data: { ...stamp, ...booked, leadId, hostId: hostId ?? lead?.ownerId ?? stamp.createdBy },
  });
};

/** A status of the lead page on the current appointment; a check-in also keeps its time. */
export const setNextAppointment = async (
  tx: TenantTx,
  leadId: string,
  status: string,
  stamp: Stamp,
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
      updatedBy: stamp.updatedBy,
      rowVersion: { increment: 1 },
    },
  });
  await endDrive(tx, current, status, stamp);
};

/** The booked drive of an appointment ends with it when the customer does not come. */
export const endDrive = async (
  tx: TenantTx,
  { id: appointmentId, leadId }: AppointmentRef,
  status: string,
  stamp: Stamp,
): Promise<void> => {
  if (status === 'no_show' || status === 'cancelled') {
    await endDrives(tx, { leadId, appointmentId }, status, stamp);
  }
};
