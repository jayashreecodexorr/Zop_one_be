import type { Prisma } from '@prisma/client';
import { dayRange } from '@common/utils/date.util';
import { APP_CONFIG } from '@config/app.config';
import { OPEN_LEAD_STATUSES } from '../customers/customers.constants';
import { onTeam } from './lead-people.util';
import { JUNK_STATUS } from './leads.constants';
import type { LeadFilters, ScopeArgs } from './leads.types';

const OPEN = { in: [...OPEN_LEAD_STATUSES] };

/** Today is the day in the dealerships' time zone (APP_TIME_ZONE). */
const tabWhere = (tab: LeadFilters['tab'], userId: string, now: Date): Prisma.LeadWhereInput => {
  const today = dayRange(now, APP_CONFIG.timeZone);
  const tabs: Record<LeadFilters['tab'], Prisma.LeadWhereInput> = {
    all: {},
    mine: onTeam(userId),
    unread: { isUnread: true },
    appointments_today: { appointmentAt: { gte: today.start, lt: today.end } },
    in_showroom: { isInShowroom: true },
    be_back: { isBeBack: true, statusCode: OPEN },
  };
  return tabs[tab];
};

const followUpWhere = (followUp: LeadFilters['followUp'], now: Date): Prisma.LeadWhereInput => {
  if (followUp === 'overdue') {
    return { nextActionDueAt: { lt: now }, statusCode: OPEN };
  }
  if (followUp === 'no_next_action') {
    return { nextActionType: null, statusCode: OPEN };
  }
  return followUp === 'missed_appointment' ? { isMissedAppointment: true, statusCode: OPEN } : {};
};

/** Junk leads are hidden unless the status filter asks for them. */
export const leadListWhere = (
  {
    tab,
    statusCode,
    owner,
    sourceId,
    purchaseType,
    journey,
    followUp,
    inventoryVehicleId,
  }: LeadFilters,
  { locationIds, userId, now }: ScopeArgs,
): Prisma.LeadWhereInput => ({
  AND: [
    { statusCode: statusCode ?? { not: JUNK_STATUS } },
    followUpWhere(followUp, now),
    tabWhere(tab, userId, now),
    owner ? onTeam(owner) : {},
  ],
  storeId: { in: locationIds },
  ...(inventoryVehicleId ? { vehicles: { some: { inventoryVehicleId } } } : {}),
  ...(sourceId ? { sourceId } : {}),
  ...(purchaseType ? { purchaseType } : {}),
  ...(journey ? { journeyStage: journey } : {}),
});
