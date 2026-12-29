import type { RequestedItemStatus } from '@prisma/client';
import { ITEM_KEYS } from './lead-page.constants';
import type {
  DetailLookups,
  LeadDetailRow,
  LogEntry,
  LogRow,
  RequestedItem,
} from './lead-page.types';

/** Entries with no person, for example from a partner or a job. */
export const SYSTEM_AUTHOR = 'System';

/** The short list of the lead page: a verified file was received, a rejected one is asked again. */
const itemStatus = (status?: RequestedItemStatus): RequestedItem['status'] => {
  if (status === 'verified') {
    return 'received';
  }
  return status === 'rejected'
    ? 'requested'
    : status === 'waived'
      ? 'missing'
      : (status ?? 'missing');
};

/** Every document in a fixed order; a key with no row is missing. The payoff only with a trade-in. */
export const itemsOf = (row: LeadDetailRow): RequestedItem[] => {
  const statuses = new Map(
    row.requestedItems.map(({ documentType, status }) => [documentType, status]),
  );
  return ITEM_KEYS.filter((key) => key !== 'trade_payoff' || row.tradeIn || statuses.has(key)).map(
    (key) => ({ documentType: key, status: itemStatus(statuses.get(key)) }),
  );
};

export const toLogEntry = (log: LogRow, { people }: DetailLookups): LogEntry => {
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
