import { Module } from '@nestjs/common';
import { RolesModule } from '@modules/roles/roles.module';
import { InventoryModule } from '../inventory/inventory.module';
import { ScopeModule } from '../scope/scope.module';
import { LeadPageController } from './lead-page.controller';
import { LeadPageRepository } from './lead-page.repository';
import { LeadPageService } from './lead-page.service';
import { LeadUpdateService } from './lead-update.service';

@Module({
  imports: [InventoryModule, ScopeModule, RolesModule],
  controllers: [LeadPageController],
  providers: [LeadPageService, LeadPageRepository, LeadUpdateService],
})
export class LeadPageModule {}
