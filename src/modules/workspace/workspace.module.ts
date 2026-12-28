import { Module } from '@nestjs/common';
import { AuthModule } from '@modules/auth/auth.module';
import { RolesModule } from '@modules/roles/roles.module';
import { AccountsService } from './accounts.service';
import { WorkspaceController } from './workspace.controller';
import { WorkspaceRepository } from './workspace.repository';
import { WorkspaceService } from './workspace.service';

@Module({
  imports: [AuthModule, RolesModule],
  controllers: [WorkspaceController],
  providers: [WorkspaceService, AccountsService, WorkspaceRepository],
})
export class WorkspaceModule {}
