import { Module } from '@nestjs/common';
import { PartnerModule } from '../partner.module';
import { InventorySourcesController } from './inventory-sources.controller';
import { InventorySourcesRepository } from './inventory-sources.repository';
import { InventorySourcesService } from './inventory-sources.service';

@Module({
  imports: [PartnerModule],
  controllers: [InventorySourcesController],
  providers: [InventorySourcesService, InventorySourcesRepository],
})
export class InventorySourcesModule {}
