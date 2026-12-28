import { Module } from '@nestjs/common';
import { RolesController } from './roles.controller';
import { RolesRepository } from './roles.repository';
import { RolesService } from './roles.service';
import { SettingsRolesController } from './settings-roles.controller';
import { SettingsRolesRepository } from './settings-roles.repository';
import { SettingsRolesService } from './settings-roles.service';

@Module({
  controllers: [RolesController, SettingsRolesController],
  providers: [RolesService, RolesRepository, SettingsRolesService, SettingsRolesRepository],
  exports: [RolesService, SettingsRolesService],
})
export class RolesModule {}
