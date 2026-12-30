import { Injectable } from '@nestjs/common';
import { TenantContext } from '@middleware/tenant-context';
import {
  isNewVehicle,
  newVehicleData,
  vehicleChanges,
} from '@modules/partner/vehicle-columns.util';
import type { VehicleInput } from '@modules/partner/partner.types';
import { toVehicleInput } from '@modules/partner/vehicle-input.util';
import { LocationScopeService } from '../scope/location-scope.service';
import { ImportsRepository } from './imports.repository';
import { rowCheck } from './import-check.util';
import { ROW_MESSAGE } from './imports.constants';
import { newerRowsOf, vehicleMatcher, vehicleValues } from './vehicle-rows.util';
import type {
  ImportPlanner,
  ImportRecord,
  ImportRowCheck,
  ImportRunOptions,
  VehicleWrites,
} from './imports.types';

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
    const newerRows = newerRowsOf(records, inputs);
    const [locationId = null] = await this.locationScope.allowedIds();
    const writes: VehicleWrites = { creates: [], updates: [] };
    const checks = records.map((record, index): ImportRowCheck => {
      const input = inputs[index] ?? null;
      if (!input) {
        return rowCheck(record, 'error', ROW_MESSAGE.STOCK_MISSING);
      }
      const newerRow = newerRows.get(record.row);
      if (newerRow !== undefined) {
        return rowCheck(record, 'skip', ROW_MESSAGE.sameAs(newerRow));
      }
      const { existing, stockNumber } = match(input);
      if (existing) {
        // Extra details from the partner stay: a file has none
        writes.updates.push({
          id: existing.id,
          data: { ...vehicleChanges(input, stockNumber), extraDetails: undefined },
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

  private async matcher(inputs: (VehicleInput | null)[]) {
    const sent = inputs.flatMap((input) => (input ? [input] : []));
    return vehicleMatcher(
      await this.importsRepository.findVehicles(
        sent.map(({ stockNumber }) => stockNumber),
        sent.flatMap(({ vin }) => (vin ? [vin] : [])),
      ),
    );
  }
}
