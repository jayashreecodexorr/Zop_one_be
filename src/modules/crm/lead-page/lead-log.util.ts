import { toDay } from '@common/utils/day.util';
import type { OptionRow } from '../lead-options/lead-options.types';
import { TRADE_DOCUMENT } from './lead-page.constants';
import type {
  DetailLookups,
  LeadDetailRow,
  LogEntry,
  LogRow,
  RequestedItem,
} from './lead-detail.types';

/** Entries with no person, for example from a partner or a job. */
export const SYSTEM_AUTHOR = 'System';

/**
 * The default documents of the dealership and the others asked for on this lead; one with no row is
 * missing. The payoff only with a trade-in.
 */
export const itemsOf = (row: LeadDetailRow, documents: OptionRow[]): RequestedItem[] => {
  const asked = new Map(row.requestedItems.map((item) => [item.documentType, item]));
  return documents
    .filter(
      ({ code, isDefault }) =>
        asked.has(code) || (isDefault && (code !== TRADE_DOCUMENT || row.tradeIn)),
    )
    .map(({ code, label }) => {
      const item = asked.get(code);
      return {
        id: item?.id ?? null,
        documentType: code,
        label,
        status: item?.status ?? 'missing',
        dueOn: toDay(item?.dueOn ?? null),
        reason: item?.reason ?? null,
      };
    });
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
