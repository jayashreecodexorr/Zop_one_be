import { LIMITS } from '@common/constants';
import { toLeadListItem, toUserSummary } from '../leads/leads.util';
import { ENGAGEMENT_HOURS, ITEM_KEYS } from './lead-page.constants';
import type {
  DetailLookups,
  Engagement,
  LeadDetail,
  LeadDetailRow,
  LogEntry,
  LogRow,
  RequestedItem,
} from './lead-page.types';

/** Entries with no person, for example from a partner or a job. */
const SYSTEM_AUTHOR = 'System';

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

/** Every document in a fixed order; a key with no row is missing. The payoff only with a trade-in. */
const itemsOf = (row: LeadDetailRow): RequestedItem[] => {
  const statuses = new Map(
    row.requestedItems.map(({ documentType, status }) => [documentType, status]),
  );
  return ITEM_KEYS.filter((key) => key !== 'trade_payoff' || row.tradeIn || statuses.has(key)).map(
    (key) => ({ documentType: key, status: statuses.get(key) ?? 'missing' }),
  );
};

const toLogEntry = (log: LogRow, { people }: DetailLookups): LogEntry => {
  const base = {
    id: log.id,
    type: log.type,
    author: log.actor?.name ?? SYSTEM_AUTHOR,
    at: log.createdAt,
  };
  switch (log.type) {
    case 'status':
      return { ...base, from: log.fromStatus, ...(log.status ? { status: log.status } : {}) };
    case 'journey':
      return { ...base, ...(log.stage ? { stage: log.stage } : {}) };
    case 'event':
      return { ...base, ...(log.event ? { event: log.event } : {}), detail: log.detail };
    case 'assigned':
      return { ...base, assignees: log.assigneeIds.flatMap((id) => people.get(id) ?? []) };
    default:
      return base;
  }
};

export const toLeadDetail = (row: LeadDetailRow, lookups: DetailLookups, now: Date): LeadDetail => {
  const [pinned] = row.notes;
  return {
    ...toLeadListItem(row, now),
    conversationId: row.id,
    dealership: row.tenant.name,
    customerId: row.customerId,
    bdcAgent: row.bdcAgent ? toUserSummary(row.bdcAgent) : null,
    vehicles: row.vehicles.map(({ name, isPrimary, inventoryVehicleId }) => ({
      name,
      isPrimary,
      inventory: (inventoryVehicleId && lookups.vehicles.get(inventoryVehicleId)) || null,
      quotesCount: 0,
    })),
    pinnedNote: pinned
      ? { body: pinned.body, author: pinned.author?.name ?? SYSTEM_AUTHOR, at: pinned.createdAt }
      : null,
    extraDetails: row.extraDetails,
    inquiriesCount: 0,
    tasksCount: 0,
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
    credit: null,
    tradeIn: row.tradeIn,
    requestedItems: itemsOf(row),
  };
};
