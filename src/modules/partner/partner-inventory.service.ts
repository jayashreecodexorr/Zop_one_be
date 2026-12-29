import { Injectable } from '@nestjs/common';
import { ERROR_CODE, LIMITS, MESSAGES } from '@common/constants';
import { AppException } from '@common/utils/app.exception';
import { InventorySyncService } from './inventory-sync.service';
import { resultOf, vehicleList } from './partner-inventory.util';
import { PartnerLogService } from './partner-log.service';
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
    private readonly inventorySyncService: InventorySyncService,
    private readonly partnerLogService: PartnerLogService,
  ) {}

  sync(call: PartnerCall): Promise<InventoryResult> {
    return this.partnerLogService.track(call, inventoryResultSchema, () =>
      this.save(call.key, call.body),
    );
  }

  /** One vehicle that cannot be saved does not stop the others; it is named in errors. */
  private async save(key: PartnerKey, body: unknown): Promise<PartnerOutcome<InventoryResult>> {
    const list = vehicleList(body);
    if (list.length === 0 || list.length > LIMITS.PARTNER_VEHICLES_MAX) {
      throw new AppException(ERROR_CODE.VALIDATION_FAILED, MESSAGES.DETAIL.VEHICLES_COUNT);
    }
    const data = resultOf(await this.inventorySyncService.receive(key, list));
    const { created, updated, sold, unchanged, skipped, failed } = data;
    return {
      data,
      result: `Created ${created}, updated ${updated}, sold ${sold}, unchanged ${unchanged}, skipped ${skipped}, failed ${failed}`,
      isDuplicate: false,
    };
  }
}
