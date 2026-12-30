import { Module } from '@nestjs/common';
import { RolesModule } from '@modules/roles/roles.module';
import { InventoryModule } from '../inventory/inventory.module';
import { JourneyModule } from '../journey/journey.module';
import { LeadOptionsModule } from '../lead-options/lead-options.module';
import { ScopeModule } from '../scope/scope.module';
import { LeadPageController } from './lead-page.controller';
import { LeadPageRepository } from './lead-page.repository';
import { LeadPageService } from './lead-page.service';
import { LeadUpdateService } from './lead-update.service';

@Module({
  imports: [InventoryModule, JourneyModule, LeadOptionsModule, ScopeModule, RolesModule],
  controllers: [LeadPageController],
  providers: [LeadPageService, LeadPageRepository, LeadUpdateService],
})
export class LeadPageModule {}
