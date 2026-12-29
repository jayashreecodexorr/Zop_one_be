import { randomUUID } from 'node:crypto';
import { LeadLogType, LeadStatus } from '@prisma/client';
import { LIMITS } from '@common/constants';
import { vehicleName } from '../inventory/inventory.util';
import { LEAD_LIMITS } from '../leads/leads.constants';
import { sourceOf, typeOf } from './lead-words.util';
import { IMPORT_LOG_DETAIL } from './imports.constants';
import type { LeadImportScope, LeadRowArgs, LeadWrites } from './imports.types';

export const emptyLeadWrites = (): LeadWrites => ({
  customers: [],
  customerUpdates: [],
  leads: [],
  vehicles: [],
  notes: [],
  logs: [],
});

const noteOf = (values: Record<string, string>): string =>
  (values.notes ?? '').slice(0, LEAD_LIMITS.NOTE_MAX);

/** A duplicate: the open lead stays and gets the notes of the row as a pinned note. */
export const addToOpenLead = (
  writes: LeadWrites,
  leadId: string,
  values: Record<string, string>,
  actorId: string,
): void => {
  const note = noteOf(values);
  if (note) {
    writes.notes.push({ leadId, authorId: actorId, body: note, isPinned: true });
  }
  writes.logs.push({
    leadId,
    actorId,
    type: LeadLogType.event,
    event: 'import_updated',
    detail: IMPORT_LOG_DETAIL,
  });
};

/** The vehicle of the row: the inventory vehicle it names, or its text as a name only. */
const addVehicle = (
  writes: LeadWrites,
  leadId: string,
  vehicle: LeadRowArgs['vehicle'],
  text: string,
): void => {
  if (vehicle ?? text) {
    const name = vehicle ? vehicleName(vehicle) : text.slice(0, LIMITS.NAME_MAX);
    writes.vehicles.push({
      leadId,
      inventoryVehicleId: vehicle?.id ?? null,
      name,
      isPrimary: true,
    });
  }
};

/** Adds the customer (when new), the lead, its vehicle, pinned note and first log entry. */
export const addLead = (
  writes: LeadWrites,
  { person, customerId, values, vehicle }: LeadRowArgs,
  { dealerId, storeId, actorId }: LeadImportScope,
): void => {
  const { phoneKey, ...contact } = person;
  const leadCustomerId = customerId ?? randomUUID();
  if (!customerId) {
    writes.customers.push({ id: leadCustomerId, dealerId, ...contact, phoneKey });
  }
  const leadId = randomUUID();
  writes.leads.push({
    id: leadId,
    dealerId,
    storeId,
    customerId: leadCustomerId,
    createdBy: actorId,
    source: sourceOf(values.source),
    purchaseType: typeOf(values.purchase_type),
  });
  addVehicle(writes, leadId, vehicle, values.vehicle ?? '');
  const note = noteOf(values).slice(0, LEAD_LIMITS.NOTE_MAX);
  if (note) {
    writes.notes.push({ leadId, authorId: actorId, body: note, isPinned: true });
  }
  writes.logs.push({
    leadId,
    actorId,
    type: LeadLogType.status,
    fromStatus: null,
    status: LeadStatus.not_contacted,
  });
};
