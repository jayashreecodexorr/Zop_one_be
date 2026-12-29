import { Body, Controller, Get, Param, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { MESSAGES, PERMISSION } from '@common/constants';
import { ApiResult } from '@common/types/api.types';
import { ApiDocs } from '@middleware/api-docs.decorator';
import { RequirePermission } from '@middleware/auth.decorators';
import { uuidPipe, ZodValidationPipe } from '@middleware/zod-validation.pipe';
import {
  convertSchema,
  createWorksheetSchema,
  updateVersionSchema,
  versionStatusSchema,
} from './dto/worksheet.dto';
import { WORKSHEETS_API } from './worksheets.constants';
import { WorksheetsService } from './worksheets.service';
import type {
  ConvertDto,
  CreateWorksheetDto,
  UpdateVersionDto,
  VersionStatusDto,
} from './worksheets.types';

const { ID, SUMMARY } = WORKSHEETS_API;
const { SUCCESS } = MESSAGES;

@ApiTags(WORKSHEETS_API.TAG)
@ApiBearerAuth()
@RequirePermission(PERMISSION.LEADS_UPDATE)
@Controller()
export class WorksheetsController {
  constructor(private readonly worksheetsService: WorksheetsService) {}

  @Get(WORKSHEETS_API.INTEREST)
  @RequirePermission(PERMISSION.LEADS_VIEW)
  @ApiDocs({ summary: SUMMARY.LIST })
  list(@Param(ID, uuidPipe) id: string) {
    return this.worksheetsService.listOf(id);
  }

  @Post(WORKSHEETS_API.INTEREST)
  @ApiDocs({ summary: SUMMARY.CREATE, body: createWorksheetSchema })
  async create(
    @Param(ID, uuidPipe) id: string,
    @Body(new ZodValidationPipe(createWorksheetSchema)) dto: CreateWorksheetDto,
  ) {
    return new ApiResult(await this.worksheetsService.create(id, dto), SUCCESS.CREATED);
  }

  @Get(WORKSHEETS_API.ONE)
  @RequirePermission(PERMISSION.LEADS_VIEW)
  @ApiDocs({ summary: SUMMARY.GET })
  get(@Param(ID, uuidPipe) id: string) {
    return this.worksheetsService.get(id);
  }

  @Post(WORKSHEETS_API.VERSIONS)
  @ApiDocs({ summary: SUMMARY.REVISE, body: createWorksheetSchema })
  async revise(
    @Param(ID, uuidPipe) id: string,
    @Body(new ZodValidationPipe(createWorksheetSchema)) dto: CreateWorksheetDto,
  ) {
    return new ApiResult(await this.worksheetsService.revise(id, dto), SUCCESS.CREATED);
  }

  @Post(WORKSHEETS_API.CONVERT)
  @ApiDocs({ summary: SUMMARY.CONVERT, body: convertSchema })
  async convert(
    @Param(ID, uuidPipe) id: string,
    @Body(new ZodValidationPipe(convertSchema)) dto: ConvertDto,
  ) {
    return new ApiResult(await this.worksheetsService.convert(id, dto), SUCCESS.SAVED);
  }

  @Patch(WORKSHEETS_API.VERSION)
  @ApiDocs({ summary: SUMMARY.UPDATE, body: updateVersionSchema })
  async update(
    @Param(ID, uuidPipe) id: string,
    @Body(new ZodValidationPipe(updateVersionSchema)) dto: UpdateVersionDto,
  ) {
    return new ApiResult(await this.worksheetsService.update(id, dto), SUCCESS.SAVED);
  }

  @Post(WORKSHEETS_API.STATUS)
  @ApiDocs({ summary: SUMMARY.STATUS, body: versionStatusSchema })
  async setStatus(
    @Param(ID, uuidPipe) id: string,
    @Body(new ZodValidationPipe(versionStatusSchema)) dto: VersionStatusDto,
  ) {
    return new ApiResult(await this.worksheetsService.setStatus(id, dto), SUCCESS.SAVED);
  }
}
