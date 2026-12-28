import { Body, Controller, Get, Param, Patch } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { PERMISSION } from '@common/constants';
import { ApiDocs } from '@middleware/api-docs.decorator';
import { RequirePermission } from '@middleware/auth.decorators';
import { uuidPipe, ZodValidationPipe } from '@middleware/zod-validation.pipe';
import { updateLeadSchema } from './dto/lead-update.dto';
import { LEAD_PAGE_API } from './lead-page.constants';
import { LeadPageService } from './lead-page.service';
import type { UpdateLeadDto } from './lead-page.types';
import { LeadUpdateService } from './lead-update.service';

const { ID, SUMMARY } = LEAD_PAGE_API;

/**
 * The lead page. Reading needs leads.view; a change needs leads.update, or showroom.manage for
 * appointment, appointmentStatus and showroom only.
 */
@ApiTags(LEAD_PAGE_API.TAG)
@ApiBearerAuth()
@Controller(LEAD_PAGE_API.ROUTE)
export class LeadPageController {
  constructor(
    private readonly leadPageService: LeadPageService,
    private readonly leadUpdateService: LeadUpdateService,
  ) {}

  @Get(LEAD_PAGE_API.BY_ID)
  @RequirePermission(PERMISSION.LEADS_VIEW)
  @ApiDocs({ summary: SUMMARY.GET })
  get(@Param(ID, uuidPipe) id: string) {
    return this.leadPageService.detail(id);
  }

  @Patch(LEAD_PAGE_API.BY_ID)
  @RequirePermission(PERMISSION.LEADS_UPDATE, PERMISSION.SHOWROOM_MANAGE)
  @ApiDocs({ summary: SUMMARY.UPDATE, body: updateLeadSchema })
  update(
    @Param(ID, uuidPipe) id: string,
    @Body(new ZodValidationPipe(updateLeadSchema)) dto: UpdateLeadDto,
  ) {
    return this.leadUpdateService.update(id, dto);
  }
}
