import { Body, Controller, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { MESSAGES, PERMISSION } from '@common/constants';
import { ApiResult } from '@common/types/api.types';
import { ApiDocs } from '@middleware/api-docs.decorator';
import { RequirePermission } from '@middleware/auth.decorators';
import { uuidPipe, ZodValidationPipe } from '@middleware/zod-validation.pipe';
import { CREDIT_API } from './credit.constants';
import type { CreateLenderDto, ListLendersDto, UpdateLenderDto } from './credit.types';
import { createLenderSchema, listLendersSchema, updateLenderSchema } from './dto/credit.dto';
import { LendersService } from './lenders.service';

const { SUMMARY } = CREDIT_API;

@ApiTags(CREDIT_API.TAG)
@ApiBearerAuth()
@RequirePermission(PERMISSION.DEALERSHIP_MANAGE)
@Controller(CREDIT_API.LENDERS)
export class LendersController {
  constructor(private readonly lendersService: LendersService) {}

  @Get()
  @RequirePermission(PERMISSION.LEADS_VIEW)
  @ApiDocs({ summary: SUMMARY.LENDERS, query: listLendersSchema })
  list(@Query(new ZodValidationPipe(listLendersSchema)) { all }: ListLendersDto) {
    return this.lendersService.list(!all);
  }

  @Post()
  @ApiDocs({ summary: SUMMARY.ADD_LENDER, body: createLenderSchema })
  async create(@Body(new ZodValidationPipe(createLenderSchema)) dto: CreateLenderDto) {
    return new ApiResult(await this.lendersService.create(dto), MESSAGES.SUCCESS.CREATED);
  }

  @Patch(CREDIT_API.LENDER)
  @ApiDocs({ summary: SUMMARY.SAVE_LENDER, body: updateLenderSchema })
  async update(
    @Param(CREDIT_API.ID, uuidPipe) id: string,
    @Body(new ZodValidationPipe(updateLenderSchema)) dto: UpdateLenderDto,
  ) {
    return new ApiResult(await this.lendersService.update(id, dto), MESSAGES.SUCCESS.SAVED);
  }
}
