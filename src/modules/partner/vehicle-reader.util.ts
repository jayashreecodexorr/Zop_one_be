import { isRecord, nameKey, textOf } from './partner-payload.util';
import type { FieldReader, PayloadField, SourceMapping, VehicleField } from './partner.types';
import { NESTED_DEPTH, TOP_LEVEL_FIELDS, VEHICLE_FIELDS } from './vehicle-fields.constants';

const isFilled = (value: unknown): boolean =>
  Array.isArray(value) ? value.length > 0 : textOf(value) !== '';

/** Every named field with its path ("pricing.internet"): the top level first, then the objects inside. */
const fieldsOf = (item: Record<string, unknown>) => {
  const fields: PayloadField[] = [];
  let level: [string, Record<string, unknown>][] = [['', item]];
  for (let depth = 0; depth <= NESTED_DEPTH && level.length; depth += 1) {
    const next: typeof level = [];
    for (const [parent, record] of level) {
      for (const [name, value] of Object.entries(record)) {
        const path = parent + name;
        fields.push({ path, key: nameKey(name), value, depth });
        if (isRecord(value)) {
          next.push([`${path}.`, value]);
        }
      }
    }
    level = next;
  }
  return fields;
};

/**
 * Finds the vehicle columns in a payload. A mapped column reads only its mapped field; any other one
 * takes the first known name that has a value. used tells which path filled which column.
 */
export const readerOf = (
  item: Record<string, unknown>,
  mapping: SourceMapping = {},
): FieldReader => {
  const fields = fieldsOf(item);
  // A field the user gave to one column is not guessed for another
  const mapped = new Set(Object.values(mapping));
  const open = fields.filter(({ value, path }) => isFilled(value) && !mapped.has(path));
  const used = new Map<string, VehicleField>();
  const find = (name: VehicleField) => {
    const path = mapping[name];
    if (path !== undefined) {
      return fields.find((field) => field.path === path);
    }
    const isDeep = !TOP_LEVEL_FIELDS.includes(name);
    return VEHICLE_FIELDS[name]
      .map((alias) =>
        open.find(({ key, depth }) => key === nameKey(alias) && (isDeep || depth === 0)),
      )
      .find((field) => field !== undefined);
  };
  const pick = (name: VehicleField): unknown => {
    const field = find(name);
    if (field && !used.has(field.path)) {
      used.set(field.path, name);
    }
    return field?.value;
  };
  return { pick, used };
};
