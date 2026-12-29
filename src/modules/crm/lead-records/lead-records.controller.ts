import { Body, Controller, Delete, Get, Param, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { PERMISSION } from '@common/constants';
import { ApiDocs } from '@middleware/api-docs.decorator';
import { RequirePermission } from '@middleware/auth.decorators';
import { uuidPipe, ZodValidationPipe } from '@middleware/zod-validation.pipe';
import * as dtos from './dto/lead-records.dto';
import { LEAD_RECORDS_API } from './lead-records.constants';
import { LeadRecordsService } from './lead-records.service';
import type {
  CreateInquiryDto,
  CreateItemDto,
  CreatePreferenceDto,
  UpdateItemDto,
  UpdatePreferenceDto,
} from './lead-records.types';

const { ID, SUMMARY } = LEAD_RECORDS_API;

@ApiTags(LEAD_RECORDS_API.TAG)
@ApiBearerAuth()
@RequirePermission(PERMISSION.LEADS_UPDATE)
@Controller()
export class LeadRecordsController {
  constructor(private readonly leadRecordsService: LeadRecordsService) {}

  @Get(LEAD_RECORDS_API.INQUIRIES)
  @RequirePermission(PERMISSION.LEADS_VIEW)
  @ApiDocs({ summary: SUMMARY.INQUIRIES })
  inquiries(@Param(ID, uuidPipe) id: string) {
    return this.leadRecordsService.inquiries(id);
  }

  @Post(LEAD_RECORDS_API.INQUIRIES)
  @ApiDocs({ summary: SUMMARY.ADD_INQUIRY, body: dtos.createInquirySchema })
  addInquiry(
    @Param(ID, uuidPipe) id: string,
    @Body(new ZodValidationPipe(dtos.createInquirySchema)) dto: CreateInquiryDto,
  ) {
    return this.leadRecordsService.addInquiry(id, dto);
  }

  @Get(LEAD_RECORDS_API.PREFERENCES)
  @RequirePermission(PERMISSION.LEADS_VIEW)
  @ApiDocs({ summary: SUMMARY.PREFERENCES })
  preferences(@Param(ID, uuidPipe) id: string) {
    return this.leadRecordsService.preferences(id);
  }

  @Post(LEAD_RECORDS_API.PREFERENCES)
  @ApiDocs({ summary: SUMMARY.ADD_PREFERENCE, body: dtos.createPreferenceSchema })
  addPreference(
    @Param(ID, uuidPipe) id: string,
    @Body(new ZodValidationPipe(dtos.createPreferenceSchema)) dto: CreatePreferenceDto,
  ) {
    return this.leadRecordsService.addPreference(id, dto);
  }

  @Patch(LEAD_RECORDS_API.PREFERENCE)
  @ApiDocs({ summary: SUMMARY.UPDATE_PREFERENCE, body: dtos.updatePreferenceSchema })
  updatePreference(
    @Param(ID, uuidPipe) id: string,
    @Body(new ZodValidationPipe(dtos.updatePreferenceSchema)) dto: UpdatePreferenceDto,
  ) {
    return this.leadRecordsService.updatePreference(id, dto);
  }

  @Delete(LEAD_RECORDS_API.PREFERENCE)
  @ApiDocs({ summary: SUMMARY.DELETE_PREFERENCE })
  deletePreference(@Param(ID, uuidPipe) id: string) {
    return this.leadRecordsService.deletePreference(id);
  }

  @Get(LEAD_RECORDS_API.ITEMS)
  @RequirePermission(PERMISSION.LEADS_VIEW)
  @ApiDocs({ summary: SUMMARY.ITEMS })
  items(@Param(ID, uuidPipe) id: string) {
    return this.leadRecordsService.items(id);
  }

  @Post(LEAD_RECORDS_API.ITEMS)
  @ApiDocs({ summary: SUMMARY.ADD_ITEM, body: dtos.createItemSchema })
  addItem(
    @Param(ID, uuidPipe) id: string,
    @Body(new ZodValidationPipe(dtos.createItemSchema)) dto: CreateItemDto,
  ) {
    return this.leadRecordsService.addItem(id, dto);
  }

  @Patch(LEAD_RECORDS_API.ITEM)
  @ApiDocs({ summary: SUMMARY.UPDATE_ITEM, body: dtos.updateItemSchema })
  updateItem(
    @Param(ID, uuidPipe) id: string,
    @Body(new ZodValidationPipe(dtos.updateItemSchema)) dto: UpdateItemDto,
  ) {
    return this.leadRecordsService.updateItem(id, dto);
  }
}
