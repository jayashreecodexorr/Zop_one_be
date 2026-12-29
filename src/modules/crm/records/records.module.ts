import { Module } from '@nestjs/common';
import { RolesModule } from '@modules/roles/roles.module';
import { ScopeModule } from '../scope/scope.module';
import { AttachmentsRepository } from './attachments.repository';
import { AttachmentsService } from './attachments.service';
import { FileStoreService } from './file-store.service';
import { RecordsController } from './records.controller';
import { RecordsRepository } from './records.repository';
import { RecordsService } from './records.service';

@Module({
  imports: [RolesModule, ScopeModule],
  controllers: [RecordsController],
  providers: [
    RecordsService,
    RecordsRepository,
    AttachmentsService,
    AttachmentsRepository,
    FileStoreService,
  ],
  exports: [RecordsService, AttachmentsService, FileStoreService],
})
export class RecordsModule {}
