import { Module } from '@nestjs/common';
import { RecordsModule } from '../records/records.module';
import { ScopeModule } from '../scope/scope.module';
import { AppointmentsController } from './appointments.controller';
import { AppointmentsRepository } from './appointments.repository';
import { AppointmentsService } from './appointments.service';
import { TasksController } from './tasks.controller';
import { TasksRepository } from './tasks.repository';
import { TasksService } from './tasks.service';

@Module({
  imports: [RecordsModule, ScopeModule],
  controllers: [TasksController, AppointmentsController],
  providers: [TasksService, TasksRepository, AppointmentsService, AppointmentsRepository],
  exports: [TasksService, AppointmentsService],
})
export class ScheduleModule {}
