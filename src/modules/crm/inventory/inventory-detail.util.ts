import { fullName } from '../customers/customers.util';
import { toUserSummary } from '../leads/leads.util';
import { TIMELINE_TEXT } from './inventory.constants';
import type {
  TimelineEvent,
  VehicleDetail,
  VehicleDetailRow,
  VehicleLeadRow,
} from './inventory.types';
import { toListItem } from './inventory.util';

/** Added, then updated or sold (the last change from the DMS), and each lead that took the vehicle. */
const timelineOf = (row: VehicleDetailRow, leads: VehicleLeadRow[]): TimelineEvent[] => {
  const events: TimelineEvent[] = [
    { id: 'added', at: row.createdAt, kind: 'synced', text: TIMELINE_TEXT.ADDED },
  ];
  if (row.availability === 'sold') {
    events.push({ id: 'sold', at: row.updatedAt, kind: 'sold', text: TIMELINE_TEXT.SOLD });
  } else if (row.updatedAt > row.createdAt) {
    events.push({ id: 'updated', at: row.updatedAt, kind: 'synced', text: TIMELINE_TEXT.UPDATED });
  }
  for (const lead of leads) {
    const [link] = lead.vehicles;
    if (link) {
      const text = TIMELINE_TEXT.LEAD + fullName(lead.customer);
      events.push({ id: link.id, at: link.createdAt, kind: 'lead', text });
    }
  }
  return events.sort((a, b) => b.at.getTime() - a.at.getTime());
};

export const toVehicleDetail = (
  { extraDetails, ...row }: VehicleDetailRow,
  leads: VehicleLeadRow[],
  now: number,
): VehicleDetail => ({
  ...toListItem(row, now),
  photos: row.photos.length ? row.photos : [row.imageUrl].filter(Boolean),
  leads: leads.map(({ id, statusCode, journeyStage, lastActivityAt, customer, owner }) => ({
    id,
    name: fullName(customer),
    statusCode,
    journeyStage,
    owner: owner ? toUserSummary(owner) : null,
    lastActivityAt,
  })),
  timeline: timelineOf({ extraDetails, ...row }, leads),
  extraDetails,
  spec: null,
  pricing: null,
  disclosures: null,
  checks: null,
  carfaxUrl: null,
});
