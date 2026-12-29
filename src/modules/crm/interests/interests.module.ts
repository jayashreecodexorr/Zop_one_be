import { Module } from '@nestjs/common';
import { AppraisalsModule } from '../appraisals/appraisals.module';
import { InventoryModule } from '../inventory/inventory.module';
import { NotesModule } from '../notes/notes.module';
import { RecordsModule } from '../records/records.module';
import { WorksheetsModule } from '../worksheets/worksheets.module';
import { InterestsController } from './interests.controller';
import { InterestsRepository } from './interests.repository';
import { InterestsService } from './interests.service';

@Module({
  imports: [RecordsModule, InventoryModule, NotesModule, AppraisalsModule, WorksheetsModule],
  controllers: [InterestsController],
  providers: [InterestsService, InterestsRepository],
})
export class InterestsModule {}
