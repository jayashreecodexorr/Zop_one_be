import { Module } from '@nestjs/common';
import { AuthModule } from '@modules/auth/auth.module';
import { ViewSessionsController } from './view-sessions.controller';
import { ViewSessionsRepository } from './view-sessions.repository';
import { ViewSessionsService } from './view-sessions.service';

@Module({
  imports: [AuthModule],
  controllers: [ViewSessionsController],
  providers: [ViewSessionsService, ViewSessionsRepository],
})
export class ViewSessionsModule {}
