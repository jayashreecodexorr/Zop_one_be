import { Module } from '@nestjs/common';
import { RolesModule } from '@modules/roles/roles.module';
import { ScopeModule } from '../scope/scope.module';
import { OpportunitiesController } from './opportunities.controller';
import { OpportunitiesRepository } from './opportunities.repository';
import { OpportunitiesService } from './opportunities.service';

@Module({
  imports: [ScopeModule, RolesModule],
  controllers: [OpportunitiesController],
  providers: [OpportunitiesService, OpportunitiesRepository],
})
export class OpportunitiesModule {}
