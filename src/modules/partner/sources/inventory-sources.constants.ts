import type { VehicleField } from '../partner.types';
import { VEHICLE_FIELDS } from '../vehicle-fields.constants';

export const INVENTORY_SOURCES_API = {
  TAG: 'Partner API',
  ROUTE: 'integrations/inventory-sources',
  BY_ID: ':id',
  FIELDS: ':id/fields',
  RECORDS: ':id/records',
  ID: 'id',
  SUMMARY: {
    LIST: 'Systems that send inventory with an API key, their mapping and the number of vehicles saved, failed and waiting',
    UPDATE:
      'Rename a source, or replace its mapping { column: "path.of.its.field" }. Every JSON it sent is then read again in the background; pending counts down to 0',
    FIELDS:
      'Every field name the source sends, with an example and the column it fills now (null: only an extra detail)',
    RECORDS: 'Vehicles of the source by status; failed ones say why they are not in the inventory',
  },
} as const;

/** Columns a mapping can fill. */
export const MAPPING_FIELDS = Object.keys(VEHICLE_FIELDS) as [VehicleField, ...VehicleField[]];

export const SOURCE_LIMITS = {
  PATH_MAX: 300,
  /** The newest vehicles whose field names are listed. */
  FIELD_RECORDS: 50,
  FIELDS_MAX: 500,
  SAMPLE_MAX: 120,
} as const;
