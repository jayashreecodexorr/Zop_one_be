import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { PartnerAuthGuard } from './partner-auth.guard';
import { InventorySyncRepository } from './inventory-sync.repository';
import { InventorySyncService } from './inventory-sync.service';
import { PartnerInventoryService } from './partner-inventory.service';
import { PartnerLogRepository } from './partner-log.repository';
import { PartnerLogService } from './partner-log.service';
import { PARTNER_LOG_MODEL } from './partner.constants';
import { PartnerController } from './partner.controller';
import { PartnerRepository } from './partner.repository';
import { partnerLogSchema } from './partner.types';

@Module({
  imports: [MongooseModule.forFeature([{ name: PARTNER_LOG_MODEL, schema: partnerLogSchema }])],
  controllers: [PartnerController],
  providers: [
    PartnerAuthGuard,
    PartnerRepository,
    PartnerLogRepository,
    PartnerLogService,
    PartnerInventoryService,
    InventorySyncRepository,
    InventorySyncService,
  ],
  exports: [PartnerLogService, InventorySyncService],
})
export class PartnerModule {}
