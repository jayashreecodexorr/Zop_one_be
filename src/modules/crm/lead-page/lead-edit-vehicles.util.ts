import { MESSAGES } from '@common/constants';
import type { TenantTx } from '@common/types/repository.types';
import { refuse } from '../records/records.util';
import type { LeadChanges } from './lead-change.util';
import { FIELD_LABELS } from './lead-page.constants';
import type { EditContext, LeadState, VehicleChoice } from './lead-page.types';

const vehicleKey = (vehicles: VehicleChoice[]): string =>
  vehicles
    .map(({ inventoryVehicleId, isPrimary }) => `${inventoryVehicleId}:${isPrimary}`)
    .sort()
    .join();

/** A vehicle with drives, quotes or money on it stays, so nothing of the customer is lost. */
const assertUnused = async (tx: TenantTx, ids: string[]): Promise<void> => {
  const link = { vehicleInterestId: { in: ids } };
  const uses = [
    await tx.testDrive.count({ where: link }),
    await tx.worksheet.count({ where: link }),
    await tx.receipt.count({ where: link }),
  ];
  if (uses.some((count) => count > 0)) {
    throw refuse(MESSAGES.DETAIL.INTEREST_IN_USE);
  }
};

/** Vehicles that stay keep their row, with its status, feedback and quotes. */
export const editVehicles = (
  lead: LeadState,
  { vehicles }: EditContext,
  changes: LeadChanges,
): string[] => {
  if (!vehicles || vehicleKey(vehicles) === vehicleKey(lead.vehicles)) {
    return [];
  }
  changes.also(async (tx, leadId, { createdBy, updatedBy }) => {
    const saved = await tx.leadVehicle.findMany({ where: { leadId } });
    const wanted = new Map(vehicles.map((vehicle) => [vehicle.inventoryVehicleId, vehicle]));
    const isWanted = (id: string | null) => id !== null && wanted.has(id);
    const removed = saved.filter((row) => !isWanted(row.inventoryVehicleId)).map(({ id }) => id);
    await assertUnused(tx, removed);
    await tx.leadVehicle.deleteMany({ where: { id: { in: removed } } });
    const known = new Set(saved.map(({ inventoryVehicleId }) => inventoryVehicleId));
    for (const vehicle of wanted.values()) {
      const { inventoryVehicleId, isPrimary } = vehicle;
      if (known.has(inventoryVehicleId)) {
        await tx.leadVehicle.updateMany({
          where: { leadId, inventoryVehicleId },
          data: { isPrimary, updatedBy },
        });
      } else {
        await tx.leadVehicle.create({ data: { ...vehicle, leadId, createdBy, updatedBy } });
      }
    }
  });
  return [FIELD_LABELS.vehicles ?? 'vehicles'];
};
