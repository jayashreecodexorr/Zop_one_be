import { LeadLogType } from '@prisma/client';
import { IMPORT_LOG_DETAIL } from './imports.constants';
import type {
  LeadImportScope,
  LeadRowVehicle,
  LeadUpdate,
  LeadWrites,
  OpenLead,
} from './imports.types';
import { addNote, addVehicle } from './lead-import.util';
import { foundSource, typeOf } from './lead-words.util';

/** The vehicle of the row becomes the main one; one that is not on the lead yet is added. */
const setVehicle = (writes: LeadWrites, lead: OpenLead, { values, vehicle }: LeadRowVehicle) => {
  const text = values.vehicle ?? '';
  if (!vehicle && !text) {
    return undefined;
  }
  const saved = lead.vehicles.find(({ inventoryVehicleId, name }) =>
    vehicle ? inventoryVehicleId === vehicle.id : name.toLowerCase() === text.toLowerCase(),
  );
  if (!saved) {
    addVehicle(writes, lead.id, vehicle, text);
  }
  return saved?.id ?? null;
};

/**
 * A duplicate: the open lead stays and takes the newest source, purchase type, vehicle and notes of
 * the row. An empty cell changes nothing.
 */
export const addToOpenLead = (
  writes: LeadWrites,
  lead: OpenLead,
  row: LeadRowVehicle,
  { actorId, sources, types }: LeadImportScope,
): void => {
  const { values } = row;
  const update: LeadUpdate = {
    id: lead.id,
    data: {
      sourceId: foundSource(values.source, sources) ?? undefined,
      purchaseType: typeOf(values.purchase_type, types) ?? undefined,
      updatedBy: actorId,
    },
    primaryVehicle: setVehicle(writes, lead, row),
  };
  writes.leadUpdates.push(update);
  addNote(writes, lead.id, values, actorId);
  writes.logs.push({
    leadId: lead.id,
    actorId,
    type: LeadLogType.event,
    event: 'import_updated',
    detail: IMPORT_LOG_DETAIL,
  });
};
