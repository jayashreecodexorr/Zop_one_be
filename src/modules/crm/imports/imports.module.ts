import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { RolesModule } from '@modules/roles/roles.module';
import { LeadOptionsModule } from '../lead-options/lead-options.module';
import { ScopeModule } from '../scope/scope.module';
import { CustomerImportService } from './customer-import.service';
import { ImportFileRepository } from './import-file.repository';
import { IMPORT_FILE_MODEL } from './imports.constants';
import { ImportsController } from './imports.controller';
import { ImportsRepository } from './imports.repository';
import { ImportsService } from './imports.service';
import { importFileSchema } from './imports.types';
import { LeadImportService } from './lead-import.service';
import { VehicleImportService } from './vehicle-import.service';

@Module({
  imports: [
    MongooseModule.forFeature([{ name: IMPORT_FILE_MODEL, schema: importFileSchema }]),
    LeadOptionsModule,
    RolesModule,
    ScopeModule,
  ],
  controllers: [ImportsController],
  providers: [
    ImportsService,
    ImportFileRepository,
    ImportsRepository,
    LeadImportService,
    CustomerImportService,
    VehicleImportService,
  ],
  exports: [ImportsService],
})
export class ImportsModule {}
