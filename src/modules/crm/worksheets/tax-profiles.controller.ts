import { Body, Controller, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { MESSAGES, PERMISSION } from '@common/constants';
import { ApiResult } from '@common/types/api.types';
import { ApiDocs } from '@middleware/api-docs.decorator';
import { RequirePermission } from '@middleware/auth.decorators';
import { uuidPipe, ZodValidationPipe } from '@middleware/zod-validation.pipe';
import {
  createTaxProfileSchema,
  listTaxProfilesSchema,
  updateTaxProfileSchema,
} from './dto/worksheet.dto';
import { TaxProfilesService } from './tax-profiles.service';
import { WORKSHEETS_API } from './worksheets.constants';
import type {
  CreateTaxProfileDto,
  ListTaxProfilesDto,
  UpdateTaxProfileDto,
} from './worksheets.types';

const { SUMMARY } = WORKSHEETS_API;

@ApiTags(WORKSHEETS_API.TAG)
@ApiBearerAuth()
@RequirePermission(PERMISSION.DEALERSHIP_MANAGE)
@Controller(WORKSHEETS_API.TAX_PROFILES)
export class TaxProfilesController {
  constructor(private readonly taxProfilesService: TaxProfilesService) {}

  @Get()
  @RequirePermission(PERMISSION.LEADS_VIEW)
  @ApiDocs({ summary: SUMMARY.TAX_LIST, query: listTaxProfilesSchema })
  list(@Query(new ZodValidationPipe(listTaxProfilesSchema)) { all }: ListTaxProfilesDto) {
    return this.taxProfilesService.list(!all);
  }

  @Post()
  @ApiDocs({ summary: SUMMARY.TAX_CREATE, body: createTaxProfileSchema })
  async create(@Body(new ZodValidationPipe(createTaxProfileSchema)) dto: CreateTaxProfileDto) {
    return new ApiResult(await this.taxProfilesService.create(dto), MESSAGES.SUCCESS.CREATED);
  }

  @Patch(WORKSHEETS_API.TAX_PROFILE)
  @ApiDocs({ summary: SUMMARY.TAX_UPDATE, body: updateTaxProfileSchema })
  async update(
    @Param(WORKSHEETS_API.ID, uuidPipe) id: string,
    @Body(new ZodValidationPipe(updateTaxProfileSchema)) dto: UpdateTaxProfileDto,
  ) {
    return new ApiResult(await this.taxProfilesService.update(id, dto), MESSAGES.SUCCESS.SAVED);
  }
}
