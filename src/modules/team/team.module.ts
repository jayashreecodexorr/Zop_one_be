import { Module } from '@nestjs/common';
import { AuthModule } from '@modules/auth/auth.module';
import { RolesModule } from '@modules/roles/roles.module';
import { TeamAccessService } from './team-access.service';
import { TeamController } from './team.controller';
import { TeamRepository } from './team.repository';
import { TeamService } from './team.service';
import { TeamsController } from './teams.controller';
import { TeamsRepository } from './teams.repository';
import { TeamsService } from './teams.service';

@Module({
  imports: [AuthModule, RolesModule],
  controllers: [TeamController, TeamsController],
  providers: [TeamService, TeamAccessService, TeamRepository, TeamsService, TeamsRepository],
})
export class TeamModule {}
