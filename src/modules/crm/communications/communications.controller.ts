import { Body, Controller, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { MESSAGES, PERMISSION } from '@common/constants';
import { ApiResult } from '@common/types/api.types';
import { ApiDocs } from '@middleware/api-docs.decorator';
import { RequirePermission } from '@middleware/auth.decorators';
import { uuidPipe, ZodValidationPipe } from '@middleware/zod-validation.pipe';
import { COMMUNICATIONS_API } from './communications.constants';
import { CommunicationsService } from './communications.service';
import type {
  CreateCommunicationDto,
  ListCommunicationsDto,
  UpdateCommunicationDto,
} from './communications.types';
import {
  createCommunicationSchema,
  listCommunicationsSchema,
  updateCommunicationSchema,
} from './dto/communication.dto';

const { ID, SUMMARY } = COMMUNICATIONS_API;
const { SUCCESS } = MESSAGES;

@ApiTags(COMMUNICATIONS_API.TAG)
@ApiBearerAuth()
@RequirePermission(PERMISSION.LEADS_UPDATE)
@Controller()
export class CommunicationsController {
  constructor(private readonly communicationsService: CommunicationsService) {}

  @Get(COMMUNICATIONS_API.LEAD)
  @RequirePermission(PERMISSION.LEADS_VIEW)
  @ApiDocs({ summary: SUMMARY.LIST, query: listCommunicationsSchema })
  list(
    @Param(ID, uuidPipe) id: string,
    @Query(new ZodValidationPipe(listCommunicationsSchema)) query: ListCommunicationsDto,
  ) {
    return this.communicationsService.list(id, query);
  }

  @Post(COMMUNICATIONS_API.LEAD)
  @ApiDocs({ summary: SUMMARY.CREATE, body: createCommunicationSchema })
  async create(
    @Param(ID, uuidPipe) id: string,
    @Body(new ZodValidationPipe(createCommunicationSchema)) dto: CreateCommunicationDto,
  ) {
    return new ApiResult(await this.communicationsService.create(id, dto), SUCCESS.SAVED);
  }

  @Patch(COMMUNICATIONS_API.ONE)
  @ApiDocs({ summary: SUMMARY.UPDATE, body: updateCommunicationSchema })
  async update(
    @Param(ID, uuidPipe) id: string,
    @Body(new ZodValidationPipe(updateCommunicationSchema)) dto: UpdateCommunicationDto,
  ) {
    return new ApiResult(await this.communicationsService.update(id, dto), SUCCESS.SAVED);
  }
}
