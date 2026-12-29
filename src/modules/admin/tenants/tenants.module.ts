import { Module } from '@nestjs/common';
import { ImportsModule } from '@modules/crm/imports/imports.module';
import { RecordsModule } from '@modules/crm/records/records.module';
import { PartnerModule } from '@modules/partner/partner.module';
import { RolesModule } from '@modules/roles/roles.module';
import { LogoService } from './logo.service';
import { TenantEraserRepository } from './tenant-eraser.repository';
import { TenantEraserService } from './tenant-eraser.service';
import { TenantsController } from './tenants.controller';
import { TenantsRepository } from './tenants.repository';
import { TenantsService } from './tenants.service';

@Module({
  imports: [RolesModule, RecordsModule, ImportsModule, PartnerModule],
  controllers: [TenantsController],
  providers: [
    TenantsService,
    TenantsRepository,
    TenantEraserService,
    TenantEraserRepository,
    LogoService,
  ],
})
export class TenantsModule {}
