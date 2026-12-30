import { VEHICLE_READ_ONLY_FIELDS } from './imports.constants';
import type { ImportRecord, VehicleKeys, VehicleMatch, VehicleRef } from './imports.types';

/** model_trim ("Civic EX") fills model and trim when they are not mapped; read-only fields are dropped. */
export const vehicleValues = (values: Record<string, string>): Record<string, string> => {
  const [model = '', ...trim] = (values.model_trim ?? '').split(/\s+/).filter(Boolean);
  const kept = Object.entries(values).filter(
    ([field]) => !VEHICLE_READ_ONLY_FIELDS.includes(field),
  );
  return {
    ...Object.fromEntries(kept),
    model: values.model || model,
    trim: values.trim || trim.join(' '),
  };
};

const stockKey = ({ stockNumber }: Pick<VehicleKeys, 'stockNumber'>): string =>
  stockNumber.toLowerCase();

const keysOf = (input: VehicleKeys): string[] => [
  `stock:${stockKey(input)}`,
  ...(input.vin ? [`vin:${input.vin}`] : []),
];

/** Rows that a later row of the file replaces (same stock number or VIN), with that later row. */
export const newerRowsOf = (
  records: Pick<ImportRecord, 'row'>[],
  inputs: (VehicleKeys | null)[],
): Map<number, number> => {
  const usedRows = new Map<string, number>();
  const newer = new Map<number, number>();
  for (const [index, { row }] of [...records.entries()].reverse()) {
    const input = inputs[index];
    const keys = input ? keysOf(input) : [];
    const usedRow = keys.map((key) => usedRows.get(key)).find((used) => used !== undefined);
    if (usedRow !== undefined) {
      newer.set(row, usedRow);
    }
    keys.forEach((key) => usedRows.has(key) || usedRows.set(key, usedRow ?? row));
  }
  return newer;
};

/**
 * Finds the inventory vehicle of a row: by stock number in any case, else by VIN. One found by VIN
 * takes the stock number of the file, which no other vehicle has then.
 */
export const vehicleMatcher = (vehicles: VehicleRef[]) => {
  const byStock = new Map(vehicles.map((vehicle) => [stockKey(vehicle), vehicle]));
  const byVin = new Map(vehicles.filter(({ vin }) => vin).map((vehicle) => [vehicle.vin, vehicle]));
  return (input: VehicleKeys): VehicleMatch => {
    const sameStock = byStock.get(stockKey(input));
    if (sameStock) {
      return { existing: sameStock };
    }
    // Without a stock number the VIN stands in for it, and that must not replace a real one
    const isReal = input.stockNumber !== input.vin;
    return {
      existing: input.vin ? byVin.get(input.vin) : undefined,
      stockNumber: isReal ? input.stockNumber : undefined,
    };
  };
};
