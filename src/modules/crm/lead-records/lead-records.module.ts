import { Module } from '@nestjs/common';
import { LeadOptionsModule } from '../lead-options/lead-options.module';
import { RecordsModule } from '../records/records.module';
import { LeadRecordsController } from './lead-records.controller';
import { LeadRecordsRepository } from './lead-records.repository';
import { LeadRecordsService } from './lead-records.service';

@Module({
  imports: [LeadOptionsModule, RecordsModule],
  controllers: [LeadRecordsController],
  providers: [LeadRecordsService, LeadRecordsRepository],
  exports: [LeadRecordsService],
})
export class LeadRecordsModule {}
