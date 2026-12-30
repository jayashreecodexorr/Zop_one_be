import type { OptionLabels } from '../lead-options/lead-options.types';
import type { LeadChanges } from './lead-change.util';
import type { LeadChangeSet, LeadState, RequestedItemsDto } from './lead-page.types';

/** Missing removes the row; requested and received keep the time of the change. */
const itemWrite =
  ({
    documentType: key,
    status,
    dueOn,
  }: RequestedItemsDto[number]): LeadChangeSet['extra'][number] =>
  async (tx, leadId) => {
    if (status === 'missing') {
      await tx.leadRequestedItem.deleteMany({ where: { leadId, documentType: key } });
      return;
    }
    const now = new Date();
    const times =
      status === 'requested' ? { requestedAt: now, receivedAt: null } : { receivedAt: now };
    const { count } = await tx.leadRequestedItem.updateMany({
      where: { leadId, documentType: key },
      data: { status, reason: null, dueOn, ...times },
    });
    if (!count) {
      await tx.leadRequestedItem.create({
        data: { leadId, documentType: key, status, dueOn, ...times },
      });
    }
  };

/** Requested documents (asked again too) go in one email; returns their labels. */
export const setItems = (
  lead: LeadState,
  items: RequestedItemsDto,
  labels: OptionLabels,
  changes: LeadChanges,
): string[] => {
  const asked: string[] = [];
  for (const item of items) {
    const { documentType: key, status } = item;
    const label = labels.get(key) ?? key;
    const current =
      lead.requestedItems.find((row) => row.documentType === key)?.status ?? 'missing';
    if (status === 'requested') {
      asked.push(label);
    } else if (current !== status) {
      changes.event('item_status', `${label}: ${status}`);
    }
    if (status === 'requested' || current !== status) {
      changes.also(itemWrite(item));
    }
  }
  if (asked.length) {
    changes.event('items_requested', asked.join(', '));
  }
  return asked;
};
