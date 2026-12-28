import { Module } from '@nestjs/common';
import { RolesModule } from '@modules/roles/roles.module';
import { PlatformUsersController } from './platform-users.controller';
import { PlatformUsersRepository } from './platform-users.repository';
import { PlatformUsersService } from './platform-users.service';

@Module({
  imports: [RolesModule],
  controllers: [PlatformUsersController],
  providers: [PlatformUsersService, PlatformUsersRepository],
})
export class PlatformUsersModule {}
