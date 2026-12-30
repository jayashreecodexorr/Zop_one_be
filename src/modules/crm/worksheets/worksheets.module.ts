import { Module } from '@nestjs/common';
import { AppraisalsModule } from '../appraisals/appraisals.module';
import { LeadOptionsModule } from '../lead-options/lead-options.module';
import { ReceiptsModule } from '../receipts/receipts.module';
import { RecordsModule } from '../records/records.module';
import { QuoteDraftService } from './quote-draft.service';
import { TaxProfilesController } from './tax-profiles.controller';
import { TaxProfilesRepository } from './tax-profiles.repository';
import { TaxProfilesService } from './tax-profiles.service';
import { WorksheetsController } from './worksheets.controller';
import { WorksheetsRepository } from './worksheets.repository';
import { WorksheetsService } from './worksheets.service';

@Module({
  imports: [RecordsModule, ReceiptsModule, AppraisalsModule, LeadOptionsModule],
  controllers: [WorksheetsController, TaxProfilesController],
  providers: [
    WorksheetsService,
    WorksheetsRepository,
    QuoteDraftService,
    TaxProfilesService,
    TaxProfilesRepository,
  ],
  exports: [WorksheetsService],
})
export class WorksheetsModule {}
