import { Injectable } from '@nestjs/common';
import { ERROR_CODE, LIMITS, MESSAGES } from '@common/constants';
import { AppException } from '@common/utils/app.exception';
import { toVehicleInput, vehicleList } from './partner-inventory.util';
import { PartnerLogService } from './partner-log.service';
import { latestByStock, planVehicles } from './partner-vehicle-plan.util';
import { PartnerRepository } from './partner.repository';
import {
  inventoryResultSchema,
  type InventoryResult,
  type PartnerCall,
  type PartnerKey,
  type PartnerOutcome,
} from './partner.types';

@Injectable()
export class PartnerInventoryService {
  constructor(
    private readonly partnerRepository: PartnerRepository,
    private readonly partnerLogService: PartnerLogService,
  ) {}

  sync(call: PartnerCall): Promise<InventoryResult> {
    return this.partnerLogService.track(call, inventoryResultSchema, () =>
      this.save(call.key, call.body),
    );
  }

  /** Vehicles are matched by stock number, then VIN; one without either is skipped. */
  private async save(key: PartnerKey, body: unknown): Promise<PartnerOutcome<InventoryResult>> {
    const list = vehicleList(body);
    if (list.length === 0 || list.length > LIMITS.PARTNER_VEHICLES_MAX) {
      throw new AppException(ERROR_CODE.VALIDATION_FAILED, MESSAGES.DETAIL.VEHICLES_COUNT);
    }
    const inputs = latestByStock(list.map(toVehicleInput));
    const existing = await this.partnerRepository.findVehicles(
      key.dealerId,
      inputs.map(({ stockNumber }) => stockNumber),
      inputs.flatMap(({ vin }) => (vin ? [vin] : [])),
    );
    const plan = planVehicles(inputs, existing);
    plan.counts.skipped += list.length - inputs.length;
    await this.partnerRepository.saveVehicles(key, plan.creates, plan.updates);
    const { created, updated, sold, skipped } = plan.counts;
    return {
      data: plan.counts,
      result: `Created ${created}, updated ${updated}, sold ${sold}, skipped ${skipped}`,
      isDuplicate: false,
    };
  }
}
