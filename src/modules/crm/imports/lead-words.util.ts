import type { OptionRow } from '../lead-options/lead-options.types';
import { findOption } from '../lead-options/lead-options.util';
import { LEAD_DEFAULTS, LEAD_WORDS } from './imports.constants';
import type { VehicleRef } from './imports.types';

/** The value whose name or one of whose words is in the cell; the default when none is. */
const pick = <T extends string, F>(
  cell: string | undefined,
  words: readonly (readonly [T, readonly string[]])[],
  fallback: F,
): T | F => {
  const text = (cell ?? '').toLowerCase();
  const exact = words.find(([value]) => value === text.replace(/[\s-]+/g, '_'));
  const found = exact ?? words.find(([, parts]) => parts.some((part) => text.includes(part)));
  return found?.[0] ?? fallback;
};

/** A source of the dealership with this name, else the known one its words mean; null when neither. */
export const foundSource = (cell: string | undefined, sources: OptionRow[]): string | null =>
  findOption(sources, cell ?? '')?.code ?? pick(cell, LEAD_WORDS.source, null);

/** The source of a new lead. */
export const sourceOf = (cell: string | undefined, sources: OptionRow[]): string =>
  foundSource(cell, sources) ?? LEAD_DEFAULTS.source;

/** A purchase type of the dealership; null when the file does not say how the customer pays. */
export const typeOf = (cell: string | undefined, types: OptionRow[]): string | null => {
  const code = findOption(types, cell ?? '')?.code ?? pick(cell, LEAD_WORDS.type, null);
  return types.some((type) => type.code === code) ? code : null;
};

/** Inventory vehicles by lower-case stock number and VIN, for the vehicle cell of a lead row. */
export const vehicleLookup = (vehicles: VehicleRef[]): Map<string, VehicleRef> =>
  new Map(
    vehicles.flatMap((vehicle) => [
      [vehicle.stockNumber.toLowerCase(), vehicle] as const,
      ...(vehicle.vin ? [[vehicle.vin.toLowerCase(), vehicle] as const] : []),
    ]),
  );
