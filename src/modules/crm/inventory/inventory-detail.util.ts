import { fullName } from '../customers/customers.util';
import { toUserSummary } from '../leads/leads.util';
import { TIMELINE_TEXT } from './inventory.constants';
import type {
  TimelineEvent,
  VehicleDetail,
  VehicleDetailRow,
  VehicleLead,
  VehicleLeadRow,
  VehiclePricing,
  VehicleSpec,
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

const specOf = (row: VehicleDetailRow): VehicleSpec => ({
  vehicleType: row.vehicleType,
  bodyStyle: row.bodyStyle,
  doors: row.doors,
  displacement: row.displacement,
  cylinders: row.cylinders,
  seats: row.seats,
  fuelType: row.fuelType,
  engine: row.engine,
  transmission: row.transmission,
  drivetrain: row.drivetrain,
  interiorColour: row.interiorColour,
  location: row.location?.name ?? null,
});

const pricingOf = (row: VehicleDetailRow): VehiclePricing | null => {
  const { specialPrice, isPriceHidden, hasFinancing, hasFinancingSpecial } = row;
  return [specialPrice, isPriceHidden, hasFinancing, hasFinancingSpecial].every(
    (value) => value === null,
  )
    ? null
    : {
        specialPrice,
        isPriceHidden: isPriceHidden ?? false,
        hasFinancing: hasFinancing ?? false,
        hasFinancingSpecial: hasFinancingSpecial ?? false,
      };
};

const leadOf = (lead: VehicleLeadRow): VehicleLead => ({
  id: lead.id,
  name: fullName(lead.customer),
  statusCode: lead.statusCode,
  journeyStage: lead.journeyStage,
  journeyLabel: lead.journeyStep.label,
  owner: lead.owner ? toUserSummary(lead.owner) : null,
  lastActivityAt: lead.lastActivityAt,
});

export const toVehicleDetail = (
  row: VehicleDetailRow,
  leads: VehicleLeadRow[],
  now: number,
): VehicleDetail => ({
  ...toListItem(row, now),
  photos: row.photos.length ? row.photos : [row.imageUrl].filter(Boolean),
  leads: leads.map(leadOf),
  timeline: timelineOf(row, leads),
  extraDetails: row.extraDetails,
  description: row.description,
  features: row.features,
  spec: specOf(row),
  pricing: pricingOf(row),
  disclosures: null,
  checks: null,
  carfaxUrl: row.carfaxUrl,
});
