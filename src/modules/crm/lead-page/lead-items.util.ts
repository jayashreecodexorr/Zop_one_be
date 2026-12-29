import type { RequestedItemKey } from '@prisma/client';
import type { LeadChanges } from './lead-change.util';
import { ITEM_LABELS } from './lead-page.constants';
import type { ItemStatus, LeadChangeSet, LeadState, RequestedItemsDto } from './lead-page.types';

/** Missing removes the row; requested and received keep the time of the change. */
const itemWrite =
  (key: RequestedItemKey, status: ItemStatus): LeadChangeSet['extra'][number] =>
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
      data: { status, reason: null, ...times },
    });
    if (!count) {
      await tx.leadRequestedItem.create({ data: { leadId, documentType: key, status, ...times } });
    }
  };

/** Requested documents (asked again too) go in one email; returns their labels. */
export const setItems = (
  lead: LeadState,
  items: RequestedItemsDto,
  changes: LeadChanges,
): string[] => {
  const asked: string[] = [];
  for (const { documentType: key, status } of items) {
    const current =
      lead.requestedItems.find((item) => item.documentType === key)?.status ?? 'missing';
    if (status === 'requested') {
      asked.push(ITEM_LABELS[key]);
    } else if (current !== status) {
      changes.event('item_status', `${ITEM_LABELS[key]}: ${status}`);
    }
    if (status === 'requested' || current !== status) {
      changes.also(itemWrite(key, status));
    }
  }
  if (asked.length) {
    changes.event('items_requested', asked.join(', '));
  }
  return asked;
};
