import { Module } from '@nestjs/common';
import { InventoryModule } from '../inventory/inventory.module';
import { ScopeModule } from '../scope/scope.module';
import { LeadsController } from './leads.controller';
import { LeadsRepository } from './leads.repository';
import { LeadsService } from './leads.service';

@Module({
  imports: [InventoryModule, ScopeModule],
  controllers: [LeadsController],
  providers: [LeadsService, LeadsRepository],
})
export class LeadsModule {}
