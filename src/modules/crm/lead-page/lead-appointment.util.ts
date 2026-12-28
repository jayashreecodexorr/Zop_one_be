import { ERROR_CODE, LIMITS, MESSAGES } from '@common/constants';
import { AppException } from '@common/utils/app.exception';
import type { LeadChanges } from './lead-change.util';
import { AUTO_ACTIONS } from './lead-page.constants';
import type { AppointmentDto, AppointmentStatus, LeadState } from './lead-page.types';

/** The confirm call is done (confirmed, checked in) or removed (cancelled). */
export const endConfirmCall = (
  lead: LeadState,
  changes: LeadChanges,
  event: 'action_done' | 'next_action_removed',
): void => {
  if (lead.isNextActionForAppointment) {
    changes.event(event, lead.nextActionTitle);
    changes.nextAction(null);
  }
};

/** Books an appointment, or moves the booked one; adds the confirm call unless a next action came too. */
export const bookAppointment = (
  lead: LeadState,
  { startsAt, purpose }: AppointmentDto,
  changes: LeadChanges,
  hasNextAction: boolean,
): void => {
  if (!hasNextAction) {
    const dueAt = Math.max(Date.now(), new Date(startsAt).getTime() - LIMITS.DAY_MS);
    changes.nextAction({ type: 'call', title: AUTO_ACTIONS.CONFIRM, dueAt: new Date(dueAt) }, true);
  }
  changes.update({
    appointmentAt: new Date(startsAt),
    appointmentPurpose: purpose,
    isAppointmentConfirmed: false,
    isMissedAppointment: false,
  });
  changes.event(lead.appointmentAt ? 'appointment_moved' : 'appointment_booked', purpose);
  changes.advance('appointment');
};

/** A no-show clears the appointment and adds a call to rebook it, due now. */
export const setAppointment = (
  lead: LeadState,
  status: AppointmentStatus,
  changes: LeadChanges,
): void => {
  if (!lead.appointmentAt) {
    throw new AppException(ERROR_CODE.INVALID_STATE, MESSAGES.DETAIL.NO_APPOINTMENT);
  }
  const purpose = lead.appointmentPurpose;
  if (status === 'confirmed') {
    changes.update({ isAppointmentConfirmed: true });
    changes.event('appointment_confirmed', purpose);
    endConfirmCall(lead, changes, 'action_done');
    return;
  }
  changes.clearAppointment();
  if (status === 'cancelled') {
    changes.event('appointment_cancelled', purpose);
    endConfirmCall(lead, changes, 'next_action_removed');
    return;
  }
  changes.update({ isMissedAppointment: true });
  changes.event('no_show', purpose);
  changes.nextAction({ type: 'call', title: AUTO_ACTIONS.REBOOK, dueAt: new Date() });
};
