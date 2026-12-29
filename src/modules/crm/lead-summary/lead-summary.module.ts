import { Module } from '@nestjs/common';
import { RecordsModule } from '../records/records.module';
import { ScheduleModule } from '../schedule/schedule.module';
import { NotesModule } from '../notes/notes.module';
import { LeadRecordsModule } from '../lead-records/lead-records.module';
import { WorksheetsModule } from '../worksheets/worksheets.module';
import { LeadSummaryController } from './lead-summary.controller';
import { LeadSummaryRepository } from './lead-summary.repository';
import { LeadSummaryService } from './lead-summary.service';

@Module({
  imports: [RecordsModule, ScheduleModule, NotesModule, LeadRecordsModule, WorksheetsModule],
  controllers: [LeadSummaryController],
  providers: [LeadSummaryService, LeadSummaryRepository],
  exports: [LeadSummaryService],
})
export class LeadSummaryModule {}
