import { Body, Controller, Get, Param, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { MESSAGES, PERMISSION } from '@common/constants';
import { ApiResult } from '@common/types/api.types';
import { ApiDocs } from '@middleware/api-docs.decorator';
import { RequirePermission } from '@middleware/auth.decorators';
import { uuidPipe, ZodValidationPipe } from '@middleware/zod-validation.pipe';
import {
  createDriveSchema,
  createInterestSchema,
  updateDriveSchema,
  updateInterestSchema,
} from './dto/interest.dto';
import { INTERESTS_API } from './interests.constants';
import { InterestsService } from './interests.service';
import type {
  CreateDriveDto,
  CreateInterestDto,
  UpdateDriveDto,
  UpdateInterestDto,
} from './interests.types';

const { ID, SUMMARY } = INTERESTS_API;
const { SUCCESS } = MESSAGES;

@ApiTags(INTERESTS_API.TAG)
@ApiBearerAuth()
@RequirePermission(PERMISSION.LEADS_UPDATE)
@Controller()
export class InterestsController {
  constructor(private readonly interestsService: InterestsService) {}

  @Get(INTERESTS_API.LEAD)
  @RequirePermission(PERMISSION.LEADS_VIEW)
  @ApiDocs({ summary: SUMMARY.LIST })
  list(@Param(ID, uuidPipe) id: string) {
    return this.interestsService.list(id);
  }

  @Post(INTERESTS_API.LEAD)
  @ApiDocs({ summary: SUMMARY.CREATE, body: createInterestSchema })
  async create(
    @Param(ID, uuidPipe) id: string,
    @Body(new ZodValidationPipe(createInterestSchema)) dto: CreateInterestDto,
  ) {
    return new ApiResult(await this.interestsService.add(id, dto), SUCCESS.SAVED);
  }

  @Patch(INTERESTS_API.ONE)
  @ApiDocs({ summary: SUMMARY.UPDATE, body: updateInterestSchema })
  async update(
    @Param(ID, uuidPipe) id: string,
    @Body(new ZodValidationPipe(updateInterestSchema)) dto: UpdateInterestDto,
  ) {
    return new ApiResult(await this.interestsService.update(id, dto), SUCCESS.SAVED);
  }

  @Post(INTERESTS_API.DRIVES)
  @ApiDocs({ summary: SUMMARY.DRIVE_CREATE, body: createDriveSchema })
  async addDrive(
    @Param(ID, uuidPipe) id: string,
    @Body(new ZodValidationPipe(createDriveSchema)) dto: CreateDriveDto,
  ) {
    return new ApiResult(await this.interestsService.addDrive(id, dto), SUCCESS.SAVED);
  }

  @Patch(INTERESTS_API.DRIVE)
  @ApiDocs({ summary: SUMMARY.DRIVE_UPDATE, body: updateDriveSchema })
  async updateDrive(
    @Param(ID, uuidPipe) id: string,
    @Body(new ZodValidationPipe(updateDriveSchema)) dto: UpdateDriveDto,
  ) {
    return new ApiResult(await this.interestsService.updateDrive(id, dto), SUCCESS.SAVED);
  }
}
