import { ERROR_CODE, MESSAGES } from '@common/constants';
import { AppException } from '@common/utils/app.exception';
import { NEW_STATUSES } from '../leads/leads.constants';
import type { LeadChanges } from './lead-change.util';
import { CLOSED_STATUSES, CONTACT_CHANNELS, WORK_FIELDS } from './lead-page.constants';
import type { LeadState, NextActionDto, UpdateLeadDto, VehicleChoice } from './lead-page.types';
import { setItems } from './lead-items.util';
import { bookAppointment, setAppointment } from './lead-appointment.util';
import { sell, visit } from './lead-visit.util';

const CLOSED = new Set<string>(CLOSED_STATUSES);

/** A lost or junk lead takes work only when the same body reopens it, and is not sold before. */
export const assertOpen = (lead: LeadState, dto: UpdateLeadDto): void => {
  const isSellingClosed = dto.statusCode === 'sold' && CLOSED.has(lead.statusCode);
  const status = dto.statusCode ?? lead.statusCode;
  if (
    isSellingClosed ||
    (CLOSED.has(status) && WORK_FIELDS.some((key) => dto[key] !== undefined))
  ) {
    throw new AppException(ERROR_CODE.INVALID_STATE, MESSAGES.DETAIL.LEAD_CLOSED);
  }
  // Appt. Set is reached by booking: it needs an appointment, booked or in the same body
  if (dto.journeyStage === 'appointment' && !lead.appointmentAt && !dto.appointment) {
    throw new AppException(ERROR_CODE.INVALID_STATE, MESSAGES.DETAIL.NO_APPOINTMENT);
  }
};

/** A done call, message or email reached the customer: last activity, working, contacted. */
const saveNextAction = (
  lead: LeadState,
  { nextAction: next, nextActionDone }: NextActionDto,
  changes: LeadChanges,
): void => {
  const done = nextActionDone ? lead.nextActionType : null;
  if (done) {
    changes.event('action_done', lead.nextActionTitle);
  }
  if (done && done !== 'task') {
    changes.update({ lastActivityAt: new Date(), lastActivityChannel: CONTACT_CHANNELS[done] });
    if (NEW_STATUSES.includes(changes.currentStatus)) {
      changes.setStatus('working');
    }
    changes.advance('contacted');
  }
  if (next === undefined && !done) {
    return;
  }
  changes.nextAction(next ? { ...next, dueAt: new Date(next.dueAt) } : null);
  if (next) {
    changes.event('next_action_saved', next.title);
  } else if (!done && lead.nextActionType) {
    changes.event('next_action_removed', lead.nextActionTitle);
  }
};

/** The work part of PATCH /leads/:id, after the edit. Returns the labels of the documents to email. */
export const workLead = (
  lead: LeadState,
  dto: UpdateLeadDto,
  changes: LeadChanges,
  vehicles: VehicleChoice[],
): string[] => {
  saveNextAction(lead, dto, changes);
  if (dto.appointment) {
    bookAppointment(lead, dto.appointment, changes, dto.nextAction !== undefined);
  }
  if (dto.appointmentStatus) {
    setAppointment(lead, dto.appointmentStatus, changes);
  }
  if (dto.showroom) {
    visit(lead, dto.showroom, changes);
  }
  const asked = dto.requestedItems ? setItems(lead, dto.requestedItems, changes) : [];
  if (dto.statusCode === 'sold') {
    sell(lead, vehicles.find(({ isPrimary }) => isPrimary)?.inventoryVehicleId ?? null, changes);
  }
  return asked;
};
