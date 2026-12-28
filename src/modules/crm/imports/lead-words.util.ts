import type { LeadSource, LeadType } from '@prisma/client';
import { LEAD_DEFAULTS, LEAD_WORDS } from './imports.constants';
import type { VehicleRef } from './imports.types';

/** The value whose name or one of whose words is in the cell; the default when none is. */
const pick = <T extends string>(
  cell: string | undefined,
  words: readonly (readonly [T, readonly string[]])[],
  fallback: T,
): T => {
  const text = (cell ?? '').toLowerCase();
  const exact = words.find(([value]) => value === text.replace(/[\s-]+/g, '_'));
  const found = exact ?? words.find(([, parts]) => parts.some((part) => text.includes(part)));
  return found?.[0] ?? fallback;
};

export const sourceOf = (cell?: string): LeadSource =>
  pick(cell, LEAD_WORDS.source, LEAD_DEFAULTS.source);

export const typeOf = (cell?: string): LeadType => pick(cell, LEAD_WORDS.type, LEAD_DEFAULTS.type);

/** Inventory vehicles by lower-case stock number and VIN, for the vehicle cell of a lead row. */
export const vehicleLookup = (vehicles: VehicleRef[]): Map<string, VehicleRef> =>
  new Map(
    vehicles.flatMap((vehicle) => [
      [vehicle.stockNumber.toLowerCase(), vehicle] as const,
      ...(vehicle.vin ? [[vehicle.vin.toLowerCase(), vehicle] as const] : []),
    ]),
  );
