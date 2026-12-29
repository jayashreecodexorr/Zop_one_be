import { LIMITS } from '@common/constants';
import { toLeadListItem, toUserSummary } from '../leads/leads.util';
import { itemsOf, SYSTEM_AUTHOR, toLogEntry } from './lead-log.util';
import { fieldsOf, milestonesOf } from './lead-fields.util';
import { ENGAGEMENT_HOURS } from './lead-page.constants';
import type { DetailLookups, Engagement, LeadDetail, LeadDetailRow } from './lead-page.types';

export const engagementOf = (lastReplyAt: Date | null, now: Date): Engagement => {
  if (!lastReplyAt) {
    return 'no_response';
  }
  const hours = (now.getTime() - lastReplyAt.getTime()) / LIMITS.HOUR_MS;
  if (hours <= ENGAGEMENT_HOURS.ENGAGED) {
    return 'engaged';
  }
  return hours <= ENGAGEMENT_HOURS.COOLING ? 'cooling' : 'cold';
};

const vehiclesOf = (row: LeadDetailRow, lookups: DetailLookups): LeadDetail['vehicles'] =>
  row.vehicles.map(({ id, name, isPrimary, inventoryVehicleId, status, _count }) => ({
    vehicleInterestId: id,
    status,
    name,
    isPrimary,
    inventory: (inventoryVehicleId && lookups.vehicles.get(inventoryVehicleId)) || null,
    quotesCount: _count.worksheets,
  }));

export const toLeadDetail = (row: LeadDetailRow, lookups: DetailLookups, now: Date): LeadDetail => {
  const [pinned] = row.notes;
  return {
    ...toLeadListItem(row, now),
    conversationId: row.id,
    dealership: row.tenant.name,
    customerId: row.customerId,
    bdcAgent: row.bdcAgent ? toUserSummary(row.bdcAgent) : null,
    vehicles: vehiclesOf(row, lookups),
    pinnedNote: pinned
      ? { body: pinned.body, author: pinned.author?.name ?? SYSTEM_AUTHOR, at: pinned.createdAt }
      : null,
    extraDetails: row.extraDetails,
    fields: fieldsOf(row),
    milestones: milestonesOf(row),
    inquiriesCount: row._count.inquiries,
    tasksCount: row._count.tasks,
    notesCount: row._count.notes,
    deliveryStage: null,
    isInShowroom: row.isInShowroom,
    log: row.logs.map((log) => toLogEntry(log, lookups)),
    engagement: engagementOf(row.lastContactAt, now),
    lastContactAt: row.lastContactAt,
    isFlagged: row.isFlagged,
    profile: {
      customerKind: row.customerKind,
      budgetMin: row.budgetMin,
      budgetMax: row.budgetMax,
      paymentGoal: row.paymentGoal,
      maxDownPayment: row.maxDownPayment,
      purchaseTimeframe: row.purchaseTimeframe,
    },
    credit: row.credit,
    tradeIn: row.tradeIn,
    requestedItems: itemsOf(row),
  };
};
