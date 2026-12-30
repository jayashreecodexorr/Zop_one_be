import { engagementOf } from '../leads/lead-people.util';
import { toLeadListItem } from '../leads/leads.util';
import { UNRESOLVED } from '../schedule/schedule.constants';
import { itemsOf, SYSTEM_AUTHOR, toLogEntry } from './lead-log.util';
import { fieldsOf, milestonesOf } from './lead-fields.util';
import type { DetailLookups, LeadDetail, LeadDetailRow } from './lead-detail.types';

const vehiclesOf = (row: LeadDetailRow, lookups: DetailLookups): LeadDetail['vehicles'] =>
  row.vehicles.map(({ id, name, isPrimary, inventoryVehicleId, status, _count }) => ({
    vehicleInterestId: id,
    status,
    name,
    isPrimary,
    inventory: (inventoryVehicleId && lookups.vehicles.get(inventoryVehicleId)) || null,
    quotesCount: _count.worksheets,
  }));

const lastAppointmentOf = ({ appointments }: LeadDetailRow): LeadDetail['lastAppointment'] => {
  const last = appointments.find(({ status }) => !UNRESOLVED.includes(status));
  return last
    ? { startsAt: last.startsAt, purpose: last.purpose ?? '', status: last.status }
    : null;
};

/** The records the header and the right panel point to. */
const linksOf = (
  { tasks, appointments, notes, vehicles, _count }: LeadDetailRow,
  { people }: DetailLookups,
) => {
  const [next] = appointments
    .filter(({ status }) => UNRESOLVED.includes(status))
    .sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime());
  return {
    nextTaskId: tasks[0]?.id ?? null,
    nextAppointmentId: next?.id ?? null,
    nextAppointment: next
      ? {
          id: next.id,
          appointmentType: next.appointmentType,
          startsAt: next.startsAt,
          endsAt: next.endsAt,
          host: (next.hostId && people.get(next.hostId)) || null,
        }
      : null,
    pinnedNoteId: notes[0]?.id ?? null,
    latestQuoteIds: vehicles.flatMap(({ id, worksheets }) => {
      const versionId = worksheets[0]?.latestVersionId;
      return versionId ? [{ vehicleInterestId: id, worksheetVersionId: versionId }] : [];
    }),
    tabCounts: {
      inquiries: _count.inquiries,
      appraisals: _count.appraisals,
      vehicles: _count.vehicles,
      tasks: _count.tasks,
      notes: _count.notes,
    },
  };
};

export const toLeadDetail = (row: LeadDetailRow, lookups: DetailLookups, now: Date): LeadDetail => {
  const [pinned] = row.notes;
  return {
    ...toLeadListItem(row, now, lookups.steps),
    conversationId: row.id,
    dealership: row.tenant.name,
    customerId: row.customerId,
    customer: row.customer,
    ownerId: row.ownerId,
    bdc: row.bdcIds.flatMap((id) => lookups.people.get(id) ?? []),
    vehicles: vehiclesOf(row, lookups),
    pinnedNote: pinned
      ? { body: pinned.body, author: pinned.author?.name ?? SYSTEM_AUTHOR, at: pinned.createdAt }
      : null,
    extraDetails: row.extraDetails,
    fields: fieldsOf(row),
    milestones: milestonesOf(row),
    lastAppointment: lastAppointmentOf(row),
    ...linksOf(row, lookups),
    deliveryStage: null,
    isInShowroom: row.isInShowroom,
    log: row.logs.map((log) => toLogEntry(log, lookups)),
    engagement: engagementOf(row, row._count.communications),
    lastContactAt: row.lastContactAt,
    isFlagged: row.isFlagged,
    profile: {
      budgetMin: row.budgetMin,
      budgetMax: row.budgetMax,
      paymentGoal: row.paymentGoal,
      maxDownPayment: row.maxDownPayment,
      purchaseTimeframe: row.purchaseTimeframe,
    },
    credit: row.credit,
    tradeIn: row.tradeIn,
    requestedItems: itemsOf(row, lookups.documents),
  };
};
