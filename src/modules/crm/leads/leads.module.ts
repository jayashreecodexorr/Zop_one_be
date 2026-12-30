import { Module } from '@nestjs/common';
import { InventoryModule } from '../inventory/inventory.module';
import { JourneyModule } from '../journey/journey.module';
import { LeadOptionsModule } from '../lead-options/lead-options.module';
import { ScopeModule } from '../scope/scope.module';
import { LeadsController } from './leads.controller';
import { LeadsRepository } from './leads.repository';
import { LeadsService } from './leads.service';

@Module({
  imports: [InventoryModule, JourneyModule, LeadOptionsModule, ScopeModule],
  controllers: [LeadsController],
  providers: [LeadsService, LeadsRepository],
})
export class LeadsModule {}
