import { randomUUID } from 'node:crypto';
import { LeadLogType, LeadStatus } from '@prisma/client';
import { LIMITS } from '@common/constants';
import { vehicleName } from '../inventory/inventory.util';
import { LEAD_LIMITS } from '../leads/leads.constants';
import { sourceOf, typeOf } from './lead-words.util';
import type { LeadImportScope, LeadRowArgs, LeadWrites } from './imports.types';

export const emptyLeadWrites = (): LeadWrites => ({
  leadUpdates: [],
  customers: [],
  customerUpdates: [],
  leads: [],
  vehicles: [],
  notes: [],
  logs: [],
});

/** The notes of the row, pinned on the lead. */
export const addNote = (
  writes: LeadWrites,
  leadId: string,
  values: Record<string, string>,
  actorId: string,
): void => {
  const body = (values.notes ?? '').slice(0, LEAD_LIMITS.NOTE_MAX);
  if (body) {
    writes.notes.push({ leadId, authorId: actorId, createdBy: actorId, body, isPinned: true });
  }
};

/** The vehicle of the row: the inventory vehicle it names, or its text as a name only. */
export const addVehicle = (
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
  { dealerId, storeId, actorId, sources, types }: LeadImportScope,
): void => {
  const { phoneKey, ...contact } = person;
  const leadCustomerId = customerId ?? randomUUID();
  if (!customerId) {
    writes.customers.push({
      id: leadCustomerId,
      dealerId,
      createdBy: actorId,
      ...contact,
      phoneKey,
    });
  }
  const leadId = randomUUID();
  writes.leads.push({
    id: leadId,
    dealerId,
    storeId,
    customerId: leadCustomerId,
    createdBy: actorId,
    updatedBy: actorId,
    ownerId: actorId,
    leadType: 'retail',
    sourceId: sourceOf(values.source, sources),
    purchaseType: typeOf(values.purchase_type, types),
  });
  addVehicle(writes, leadId, vehicle, values.vehicle ?? '');
  addNote(writes, leadId, values, actorId);
  writes.logs.push({
    leadId,
    actorId,
    type: LeadLogType.status,
    fromStatus: null,
    status: LeadStatus.not_contacted,
  });
};
