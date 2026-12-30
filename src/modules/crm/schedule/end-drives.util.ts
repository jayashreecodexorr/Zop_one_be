import type { TenantTx } from '@common/types/repository.types';
import { isSameDay } from '@common/utils/date.util';
import { APP_CONFIG } from '@config/app.config';
import { BEFORE_DRIVE } from '../interests/interests.constants';
import type { Stamp } from '../records/records.types';
import { logActivity } from '../records/records.util';
import { LIVE_DRIVES } from './schedule.constants';
import type { DriveEnd, EndedDrive, LeadDrives } from './schedule.types';
import { freeVehicles, nextAppointmentOf } from './schedule-sync.util';

/** One drive ends: its times when it is done, the status of its vehicle and the activity. */
const endDrive = async (
  tx: TenantTx,
  drive: EndedDrive,
  status: DriveEnd,
  { dealerId, updatedBy }: Stamp,
): Promise<void> => {
  const { id, leadId, vehicleInterestId, scheduledAt, interest } = drive;
  const isDone = status === 'completed';
  const now = new Date();
  const startedAt = drive.startedAt ?? (scheduledAt && scheduledAt < now ? scheduledAt : now);
  await tx.testDrive.updateMany({
    where: { id },
    data: {
      status,
      ...(isDone ? { startedAt, completedAt: now } : {}),
      updatedBy,
      rowVersion: { increment: 1 },
    },
  });
  if (isDone) {
    await tx.leadVehicle.updateMany({
      where: { id: vehicleInterestId, status: { in: [...BEFORE_DRIVE.completed] } },
      data: { status: 'test_driven', rowVersion: { increment: 1 } },
    });
  }
  await logActivity(tx, {
    dealerId,
    actorId: updatedBy,
    leadId,
    recordType: 'test_drive',
    recordId: id,
    eventCode: `test_drive_${status}`,
    summary: `Test drive of ${interest.name}: ${status.replaceAll('_', ' ')}`,
    changes: { status: [drive.status, status] },
  });
};

/** Ends the drives that are still open: done, cancelled or a no-show. */
export const endDrives = async (
  tx: TenantTx,
  where: LeadDrives,
  status: DriveEnd,
  stamp: Stamp,
): Promise<EndedDrive[]> => {
  // A drive that started did happen, so only a booked one can be cancelled here
  const open = status === 'completed' ? [...LIVE_DRIVES] : ['booked'];
  const drives = await tx.testDrive.findMany({
    where: { AND: [where, { status: { in: open } }] },
    include: { interest: { select: { name: true } } },
  });
  for (const drive of drives) {
    await endDrive(tx, drive, status, stamp);
  }
  await freeVehicles(tx, where.leadId);
  return drives;
};

/** At check-out the drives of this visit are done, or did not happen. */
export const endVisitDrives = async (
  tx: TenantTx,
  leadId: string,
  hadTestDrive: boolean,
  stamp: Stamp,
): Promise<void> => {
  const visit = await nextAppointmentOf(tx, leadId);
  const drives = await tx.testDrive.findMany({
    where: { leadId, status: { in: [...LIVE_DRIVES] } },
  });
  const now = new Date();
  const ids = drives
    .filter(({ appointmentId, scheduledAt }) =>
      appointmentId
        ? appointmentId === visit?.id
        : !scheduledAt || isSameDay(scheduledAt, now, APP_CONFIG.timeZone),
    )
    .map(({ id }) => id);
  if (ids.length) {
    const where = { leadId, id: { in: ids } };
    await endDrives(tx, where, hadTestDrive ? 'completed' : 'cancelled', stamp);
  }
};
