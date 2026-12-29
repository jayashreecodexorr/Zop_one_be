import { Module } from '@nestjs/common';
import { NotesModule } from '../notes/notes.module';
import { ReceiptsModule } from '../receipts/receipts.module';
import { RecordsModule } from '../records/records.module';
import { CreditController } from './credit.controller';
import { CreditRepository } from './credit.repository';
import { CreditService } from './credit.service';
import { LendersController } from './lenders.controller';
import { LendersRepository } from './lenders.repository';
import { LendersService } from './lenders.service';

@Module({
  imports: [RecordsModule, NotesModule, ReceiptsModule],
  controllers: [CreditController, LendersController],
  providers: [CreditService, CreditRepository, LendersService, LendersRepository],
})
export class CreditModule {}
