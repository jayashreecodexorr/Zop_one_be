import { Body, Controller, HttpCode, Post, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { ApiKeyScope } from '@prisma/client';
import { HTTP_STATUS } from '@common/constants';
import { ApiDocs } from '@middleware/api-docs.decorator';
import { Public } from '@middleware/auth.decorators';
import { PartnerAuthGuard } from './partner-auth.guard';
import { PartnerInventoryService } from './partner-inventory.service';
import { PARTNER_API } from './partner.constants';
import type { PartnerRequest } from './partner.types';
import { callOf, PartnerScope } from './partner.util';

/** Called by partners (for example a DMS) with an API key, not with a login token. */
@ApiTags(PARTNER_API.TAG)
@ApiBearerAuth()
@Public()
@UseGuards(PartnerAuthGuard)
@Controller(PARTNER_API.ROUTE)
export class PartnerController {
  constructor(private readonly inventoryService: PartnerInventoryService) {}

  @Post(PARTNER_API.INVENTORY)
  @HttpCode(HTTP_STATUS.OK)
  @PartnerScope(ApiKeyScope.inventory)
  @ApiDocs({ summary: PARTNER_API.SUMMARY.INVENTORY })
  inventory(@Req() request: PartnerRequest, @Body() body: unknown) {
    return this.inventoryService.sync(callOf(request, body));
  }
}
