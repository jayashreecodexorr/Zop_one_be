import { Controller, Delete, Get, Param, Post, Query, Req, Res } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { MESSAGES, PERMISSION } from '@common/constants';
import { ApiResult } from '@common/types/api.types';
import { ApiDocs } from '@middleware/api-docs.decorator';
import { Public, RequirePermission } from '@middleware/auth.decorators';
import { uuidPipe, ZodValidationPipe } from '@middleware/zod-validation.pipe';
import { AttachmentsService } from './attachments.service';
import {
  activitySchema,
  fileLinkSchema,
  recordFilterSchema,
  uploadSchema,
} from './dto/records.dto';
import { RECORDS_API } from './records.constants';
import { RecordsService } from './records.service';
import type { ActivityDto, FileLinkDto, RecordFilterDto, UploadDto } from './records.types';

const { ID, SUMMARY } = RECORDS_API;

@ApiTags(RECORDS_API.TAG)
@ApiBearerAuth()
@Controller()
export class RecordsController {
  constructor(
    private readonly recordsService: RecordsService,
    private readonly attachmentsService: AttachmentsService,
  ) {}

  @Get(RECORDS_API.LEAD_ACTIVITY)
  @RequirePermission(PERMISSION.LEADS_VIEW)
  @ApiDocs({ summary: SUMMARY.ACTIVITY, query: activitySchema })
  activity(
    @Param(ID, uuidPipe) id: string,
    @Query(new ZodValidationPipe(activitySchema)) query: ActivityDto,
  ) {
    return this.recordsService.activity(id, query);
  }

  @Get(RECORDS_API.LEAD_FILES)
  @RequirePermission(PERMISSION.LEADS_VIEW)
  @ApiDocs({ summary: SUMMARY.LIST, query: recordFilterSchema })
  files(
    @Param(ID, uuidPipe) id: string,
    @Query(new ZodValidationPipe(recordFilterSchema)) query: RecordFilterDto,
  ) {
    return this.attachmentsService.list(id, query);
  }

  @Post(RECORDS_API.LEAD_FILES)
  @RequirePermission(PERMISSION.LEADS_UPDATE)
  @ApiDocs({ summary: SUMMARY.UPLOAD, query: uploadSchema })
  async upload(
    @Param(ID, uuidPipe) id: string,
    @Query(new ZodValidationPipe(uploadSchema)) query: UploadDto,
    @Req() request: FastifyRequest,
  ) {
    const file = await this.attachmentsService.upload(id, request, query);
    return new ApiResult(file, MESSAGES.SUCCESS.UPLOADED);
  }

  @Delete(RECORDS_API.FILE)
  @RequirePermission(PERMISSION.LEADS_UPDATE)
  @ApiDocs({ summary: SUMMARY.DELETE })
  async remove(@Param(ID, uuidPipe) id: string) {
    await this.attachmentsService.remove(id);
    return new ApiResult(null, MESSAGES.SUCCESS.DELETED);
  }

  /** Opened by the browser, which sends no token: the signature in the link allows it. */
  @Get(RECORDS_API.FILE_CONTENT)
  @Public()
  @ApiDocs({ summary: SUMMARY.OPEN, query: fileLinkSchema })
  async open(
    @Param(ID, uuidPipe) id: string,
    @Query(new ZodValidationPipe(fileLinkSchema)) query: FileLinkDto,
    @Res() reply: FastifyReply,
  ) {
    const { buffer, fileName, mimeType } = await this.attachmentsService.open(id, query);
    await reply
      .header('Content-Type', mimeType)
      .header('Content-Disposition', `inline; filename*=UTF-8''${encodeURIComponent(fileName)}`)
      .header('X-Content-Type-Options', 'nosniff')
      .header('Cache-Control', 'private, no-store')
      .send(buffer);
  }
}
