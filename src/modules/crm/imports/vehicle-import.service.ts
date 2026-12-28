import { Injectable } from '@nestjs/common';
import { TenantContext } from '@middleware/tenant-context';
import { toVehicleInput } from '@modules/partner/partner-inventory.util';
import {
  isNewVehicle,
  newVehicleData,
  vehicleChanges,
} from '@modules/partner/partner-vehicle-plan.util';
import type { VehicleInput } from '@modules/partner/partner.types';
import { LocationScopeService } from '../scope/location-scope.service';
import { ImportsRepository } from './imports.repository';
import { rowCheck } from './import-check.util';
import { ROW_MESSAGE, VEHICLE_READ_ONLY_FIELDS } from './imports.constants';
import type {
  ImportPlanner,
  ImportRecord,
  ImportRowCheck,
  ImportRunOptions,
  VehicleRef,
  VehicleWrites,
} from './imports.types';

/** model_trim ("Civic EX") fills model and trim when they are not mapped; read-only fields are dropped. */
const vehicleValues = (values: Record<string, string>): Record<string, string> => {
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

/**
 * Inventory, with the same rules as the partner API: matched by stock number, then VIN. A match
 * changes the fields the file has; a new vehicle needs a year, make and model.
 */
@Injectable()
export class VehicleImportService implements ImportPlanner {
  constructor(
    private readonly importsRepository: ImportsRepository,
    private readonly locationScope: LocationScopeService,
    private readonly context: TenantContext,
  ) {}

  async run(records: ImportRecord[], { isDryRun }: ImportRunOptions): Promise<ImportRowCheck[]> {
    const inputs = records.map(({ values }) => toVehicleInput(vehicleValues(values)));
    const match = await this.matcher(inputs);
    const [locationId = null] = await this.locationScope.allowedIds();
    const writes: VehicleWrites = { creates: [], updates: [] };
    const firstRows = new Map<string, number>();
    const checks = records.map((record, index): ImportRowCheck => {
      const input = inputs[index] ?? null;
      if (!input) {
        return rowCheck(record, 'error', ROW_MESSAGE.STOCK_MISSING);
      }
      const firstRow = firstRows.get(input.stockNumber);
      if (firstRow !== undefined) {
        return rowCheck(record, 'skip', ROW_MESSAGE.sameAs(firstRow));
      }
      firstRows.set(input.stockNumber, record.row);
      const existing = match(input);
      if (existing) {
        // Extra details from the partner stay: a file has none
        writes.updates.push({
          id: existing.id,
          data: { ...vehicleChanges(input), extraDetails: undefined },
        });
        return rowCheck(record, 'update');
      }
      if (!isNewVehicle(input)) {
        return rowCheck(record, 'error', ROW_MESSAGE.VEHICLE_FIELDS);
      }
      writes.creates.push(newVehicleData(input, this.context.dealerId, locationId));
      return rowCheck(record, 'new');
    });
    if (!isDryRun && (writes.creates.length || writes.updates.length)) {
      await this.importsRepository.saveVehicles(writes);
    }
    return checks;
  }

  /** Finds the inventory vehicle of an input: by stock number, else by VIN. */
  private async matcher(inputs: (VehicleInput | null)[]) {
    const sent = inputs.flatMap((input) => (input ? [input] : []));
    const existing = await this.importsRepository.findVehicles(
      sent.map(({ stockNumber }) => stockNumber),
      sent.flatMap(({ vin }) => (vin ? [vin] : [])),
    );
    const byStock = new Map(existing.map((vehicle) => [vehicle.stockNumber, vehicle]));
    const byVin = new Map(
      existing.filter(({ vin }) => vin).map((vehicle) => [vehicle.vin, vehicle]),
    );
    return (input: VehicleInput): VehicleRef | undefined =>
      byStock.get(input.stockNumber) ?? (input.vin ? byVin.get(input.vin) : undefined);
  }
}
