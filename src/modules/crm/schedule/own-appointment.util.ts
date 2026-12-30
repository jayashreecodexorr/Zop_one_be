import type { TenantTx } from '@common/types/repository.types';
import type { Stamp } from '../records/records.types';
import { logAppointment } from './book-appointment.util';
import { syncConfirmCall } from './confirm-call.util';
import { endDrives } from './end-drives.util';
import { LIVE_DRIVES } from './schedule.constants';
import type { AppointmentEnd, DriveBooking } from './schedule.types';
import { syncSchedule } from './schedule-sync.util';

/** The appointment that was booked for this drive alone, so it moves and ends with it; else null. */
export const ownAppointment = async (
  tx: TenantTx,
  id: string | null,
  driveId: string | undefined,
) => {
  const row =
    id &&
    (await tx.appointment.findFirst({
      where: { id, isFromTestDrive: true, status: { in: ['booked', 'confirmed'] } },
    }));
  if (!row) {
    return null;
  }
  const others = await tx.testDrive.count({
    where: { appointmentId: row.id, id: { not: driveId }, status: { in: [...LIVE_DRIVES] } },
  });
  return others ? null : row;
};

/** Ends the appointment of a drive that ended; one a user booked, or with another drive, stays. */
export const endDriveAppointment = async (
  tx: TenantTx,
  { id, leadId, appointmentId }: Omit<DriveBooking, 'at'>,
  status: AppointmentEnd,
  stamp: Stamp,
): Promise<void> => {
  const row = await ownAppointment(tx, appointmentId, id);
  if (!row) {
    return;
  }
  await tx.appointment.updateMany({
    where: { id: row.id },
    data: { status, updatedBy: stamp.updatedBy, rowVersion: { increment: 1 } },
  });
  if (status === 'no_show') {
    await tx.lead.updateMany({ where: { id: leadId }, data: { isMissedAppointment: true } });
  }
  const text = `test drive ${status.replaceAll('_', ' ')}`;
  await logAppointment(tx, row, stamp, `appointment_${status}`, text, {
    status: [row.status, status],
  });
  await syncConfirmCall(tx, leadId, stamp);
  await syncSchedule(tx, leadId);
};

/** A sold lead has no more drives to come. */
export const cancelDrives = async (tx: TenantTx, leadId: string, stamp: Stamp): Promise<void> => {
  for (const drive of await endDrives(tx, { leadId }, 'cancelled', stamp)) {
    await endDriveAppointment(tx, drive, 'cancelled', stamp);
  }
};
