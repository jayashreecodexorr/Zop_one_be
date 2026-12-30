import type { Appointment, Lead } from '@prisma/client';
import { MESSAGES } from '@common/constants';
import type { TenantTx } from '@common/types/repository.types';
import { dayRange, isSameDay } from '@common/utils/date.util';
import { APP_CONFIG } from '@config/app.config';
import { CLOSED_STATUSES } from '../lead-page/lead-page.constants';
import type { Stamp } from '../records/records.types';
import { refuse } from '../records/records.util';
import { addAppointment, logAppointment } from './book-appointment.util';
import { syncConfirmCall } from './confirm-call.util';
import { endDriveAppointment, ownAppointment } from './own-appointment.util';
import { DRIVE_APPOINTMENT, UNRESOLVED } from './schedule.constants';
import type { DriveBooking } from './schedule.types';
import { syncSchedule } from './schedule-sync.util';

const CLOSED: readonly string[] = CLOSED_STATUSES;

/** The open appointment of that day, besides the one of the drive itself. */
const appointmentOn = (tx: TenantTx, leadId: string, at: Date, ownId: string | undefined) => {
  const { start, end } = dayRange(at, APP_CONFIG.timeZone);
  return tx.appointment.findFirst({
    where: {
      leadId,
      id: { not: ownId },
      status: { in: [...UNRESOLVED] },
      startsAt: { gte: start, lt: end },
    },
    orderBy: { startsAt: 'asc' },
  });
};

/** A new time has to be confirmed again. */
const moveOwn = async (tx: TenantTx, own: Appointment, at: Date, stamp: Stamp): Promise<string> => {
  await tx.appointment.updateMany({
    where: { id: own.id },
    data: {
      startsAt: at,
      endsAt: null,
      status: 'booked',
      updatedBy: stamp.updatedBy,
      rowVersion: { increment: 1 },
    },
  });
  await logAppointment(tx, own, stamp, 'appointment_moved', 'test drive moved', {
    startsAt: [own.startsAt.toISOString(), at.toISOString()],
  });
  return own.id;
};

/** None when the customer is here now and drives today. */
const bookOwn = async (
  tx: TenantTx,
  { id: leadId, ownerId, isInShowroom }: Lead,
  startsAt: Date,
  stamp: Stamp,
): Promise<string | null> => {
  if (isInShowroom && isSameDay(startsAt, new Date(), APP_CONFIG.timeZone)) {
    return null;
  }
  const hostId = ownerId ?? stamp.createdBy;
  return addAppointment(tx, { ...DRIVE_APPOINTMENT, leadId, hostId, startsAt }, stamp);
};

/**
 * The appointment a booked drive belongs to: the open one of that day, else its own one moved to the
 * new time, else a new one.
 */
export const appointmentOfDrive = async (
  tx: TenantTx,
  booking: DriveBooking,
  stamp: Stamp,
): Promise<string | null> => {
  const { id, leadId, appointmentId, at } = booking;
  const lead = await tx.lead.findFirst({ where: { id: leadId } });
  if (!lead || CLOSED.includes(lead.statusCode)) {
    throw refuse(MESSAGES.DETAIL.LEAD_CLOSED);
  }
  const own = await ownAppointment(tx, appointmentId, id);
  const sameDay = await appointmentOn(tx, leadId, at, own?.id);
  if (sameDay) {
    await endDriveAppointment(tx, booking, 'cancelled', stamp);
    return sameDay.id;
  }
  const bookedId = own ? await moveOwn(tx, own, at, stamp) : await bookOwn(tx, lead, at, stamp);
  if (bookedId) {
    await syncConfirmCall(tx, leadId, stamp);
    await syncSchedule(tx, leadId);
  }
  return bookedId;
};
