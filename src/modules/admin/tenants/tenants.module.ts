import { Module } from '@nestjs/common';
import { RolesModule } from '@modules/roles/roles.module';
import { LogoService } from './logo.service';
import { TenantsController } from './tenants.controller';
import { TenantsRepository } from './tenants.repository';
import { TenantsService } from './tenants.service';

@Module({
  imports: [RolesModule],
  controllers: [TenantsController],
  providers: [TenantsService, TenantsRepository, LogoService],
})
export class TenantsModule {}
