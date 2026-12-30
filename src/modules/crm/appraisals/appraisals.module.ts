import { Module } from '@nestjs/common';
import { LeadOptionsModule } from '../lead-options/lead-options.module';
import { NotesModule } from '../notes/notes.module';
import { RecordsModule } from '../records/records.module';
import { AppraisalsController } from './appraisals.controller';
import { AppraisalsRepository } from './appraisals.repository';
import { AppraisalsService } from './appraisals.service';

@Module({
  imports: [RecordsModule, NotesModule, LeadOptionsModule],
  controllers: [AppraisalsController],
  providers: [AppraisalsService, AppraisalsRepository],
  exports: [AppraisalsService],
})
export class AppraisalsModule {}
