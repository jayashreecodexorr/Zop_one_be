import { Body, Controller, Get, Param, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { MESSAGES, PERMISSION } from '@common/constants';
import { ApiResult } from '@common/types/api.types';
import { ApiDocs } from '@middleware/api-docs.decorator';
import { RequirePermission } from '@middleware/auth.decorators';
import { uuidPipe, ZodValidationPipe } from '@middleware/zod-validation.pipe';
import { createReceiptSchema, updateReceiptSchema } from './dto/receipt.dto';
import { RECEIPTS_API } from './receipts.constants';
import { ReceiptsService } from './receipts.service';
import type { CreateReceiptDto, UpdateReceiptDto } from './receipts.types';

const { ID, SUMMARY } = RECEIPTS_API;

/** Finance work: receipts are added and verified by people with credit.viewSensitive. */
@ApiTags(RECEIPTS_API.TAG)
@ApiBearerAuth()
@RequirePermission(PERMISSION.CREDIT_VIEW_SENSITIVE)
@Controller()
export class ReceiptsController {
  constructor(private readonly receiptsService: ReceiptsService) {}

  @Get(RECEIPTS_API.LEAD)
  @RequirePermission(PERMISSION.LEADS_VIEW)
  @ApiDocs({ summary: SUMMARY.LIST })
  list(@Param(ID, uuidPipe) id: string) {
    return this.receiptsService.list(id);
  }

  @Post(RECEIPTS_API.LEAD)
  @ApiDocs({ summary: SUMMARY.CREATE, body: createReceiptSchema })
  async create(
    @Param(ID, uuidPipe) id: string,
    @Body(new ZodValidationPipe(createReceiptSchema)) dto: CreateReceiptDto,
  ) {
    return new ApiResult(await this.receiptsService.create(id, dto), MESSAGES.SUCCESS.SAVED);
  }

  @Patch(RECEIPTS_API.ONE)
  @ApiDocs({ summary: SUMMARY.UPDATE, body: updateReceiptSchema })
  async update(
    @Param(ID, uuidPipe) id: string,
    @Body(new ZodValidationPipe(updateReceiptSchema)) dto: UpdateReceiptDto,
  ) {
    return new ApiResult(await this.receiptsService.update(id, dto), MESSAGES.SUCCESS.SAVED);
  }
}
