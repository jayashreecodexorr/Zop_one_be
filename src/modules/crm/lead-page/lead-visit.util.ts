import { ERROR_CODE, MESSAGES } from '@common/constants';
import { today } from '@common/utils/day.util';
import { AppException } from '@common/utils/app.exception';
import type { LeadChanges } from './lead-change.util';
import { AUTO_ACTIONS } from './lead-page.constants';
import { endConfirmCall } from './lead-appointment.util';
import type { LeadState, ShowroomDto } from './lead-page.types';

const refuse = (detail: string) => new AppException(ERROR_CODE.INVALID_STATE, detail);

/** Check-in: the customer came. Check-out: left without buying, a be-back with a call-back. */
export const visit = (lead: LeadState, showroom: ShowroomDto, changes: LeadChanges): void => {
  if (showroom.action === 'check_in') {
    if (lead.isInShowroom) {
      throw refuse(MESSAGES.DETAIL.ALREADY_CHECKED_IN);
    }
    changes.update({
      isInShowroom: true,
      isBeBack: false,
      isMissedAppointment: false,
      storeVisitDate: today(),
    });
    if (lead.appointmentAt) {
      changes.appointment('checked_in');
    }
    changes.event('checked_in');
    changes.advance('visit');
    endConfirmCall(lead, changes, 'action_done');
    return;
  }
  if (!lead.isInShowroom) {
    throw refuse(MESSAGES.DETAIL.NOT_CHECKED_IN);
  }
  changes.update({
    isInShowroom: false,
    isBeBack: true,
    beBackAt: new Date(showroom.callBackAt),
  });
  if (lead.appointmentAt) {
    changes.appointment('completed');
  }
  if (showroom.hadTestDrive) {
    changes.advance('test_drive');
  }
  if (showroom.gotNumbers) {
    changes.advance('numbers');
  }
  changes.event('checked_out');
  const dueAt = new Date(showroom.callBackAt);
  changes.nextAction({ type: 'call', title: AUTO_ACTIONS.BE_BACK, dueAt }, true);
};

/** Mark as Sold: the lead closes with its primary vehicle (none is fine); the DMS makes the deal. */
export const sell = (lead: LeadState, vehicleId: string | null, changes: LeadChanges): void => {
  if (lead.isInShowroom) {
    changes.event('checked_out');
  }
  changes.update({
    soldVehicleId: vehicleId,
    isInShowroom: false,
    isBeBack: false,
    isMissedAppointment: false,
  });
  if (lead.appointmentAt) {
    changes.appointment(lead.isInShowroom ? 'completed' : 'cancelled');
  }
  changes.nextAction(null);
  if (vehicleId) {
    changes.also((tx, leadId) =>
      tx.leadVehicle.updateMany({
        where: { leadId, inventoryVehicleId: vehicleId },
        data: { status: 'purchased' },
      }),
    );
  }
  changes.advance('sold');
  changes.setStatus('sold');
};
