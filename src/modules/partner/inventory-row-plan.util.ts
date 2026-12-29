import { randomUUID } from 'node:crypto';
import { VehicleStatus } from '@prisma/client';
import type { ExistingVehicle, RowPlan, SyncRow, SyncState } from './inventory-sync.types';
import { SYNC_MESSAGE } from './partner.constants';
import type { VehicleInput } from './partner.types';
import { isNewVehicle } from './vehicle-columns.util';

/** By the source's own id (unless that id now has another VIN), then the stock number, then the VIN. */
const matchOf = (input: VehicleInput, vehicleId: string | null, vehicles: ExistingVehicle[]) => {
  const linked = vehicles.find(({ id }) => id === vehicleId);
  const isSame = linked && (!linked.vin || !input.vin || linked.vin === input.vin);
  return (
    (isSame ? linked : undefined) ??
    vehicles.find(({ stockNumber }) => stockNumber === input.stockNumber) ??
    (input.vin ? vehicles.find(({ vin }) => vin === input.vin) : undefined)
  );
};

const createPlan = (input: VehicleInput): RowPlan =>
  isNewVehicle(input)
    ? {
        result: input.availability === VehicleStatus.sold ? 'sold' : 'created',
        create: { id: randomUUID(), input },
      }
    : { result: 'failed', message: SYNC_MESSAGE.NOT_COMPLETE };

const updatePlan = (
  input: VehicleInput,
  match: ExistingVehicle,
  vehicles: ExistingVehicle[],
): RowPlan => {
  const isSold =
    input.availability === VehicleStatus.sold && match.availability !== input.availability;
  // Without a stock number the VIN stands in for it, and that must not replace a real one
  const isFree =
    input.stockNumber !== input.vin &&
    !vehicles.some(({ stockNumber }) => stockNumber === input.stockNumber);
  const stockNumber = isFree ? input.stockNumber : undefined;
  return { result: isSold ? 'sold' : 'updated', update: { id: match.id, input, stockNumber } };
};

/** How one row changes the inventory. */
export const planRow = (
  row: SyncRow,
  { records, vehicles }: SyncState,
  isForced: boolean,
): RowPlan => {
  const { input, sourceUpdatedAt } = row;
  const known = records.find(({ externalKey }) => externalKey === row.externalKey);
  const savedAt = known?.sourceUpdatedAt;
  if (!isForced && savedAt && sourceUpdatedAt && sourceUpdatedAt < savedAt) {
    return { result: 'skipped' };
  }
  if (!input) {
    return { result: 'failed', message: SYNC_MESSAGE.NO_IDENTITY };
  }
  const match = matchOf(input, known?.vehicleId ?? null, vehicles);
  if (!match) {
    return createPlan(input);
  }
  const isSame = known?.vehicleId === match.id && known.payloadHash === row.payloadHash;
  // A CSV import may have changed the vehicle since; the source then sets it right
  const isUntouched = isSame && known.status === 'saved' && match.updatedAt <= known.processedAt;
  return !isForced && isUntouched ? { result: 'unchanged' } : updatePlan(input, match, vehicles);
};
