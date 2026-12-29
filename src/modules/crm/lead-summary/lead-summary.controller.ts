import { Controller, Get, Param } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { PERMISSION } from '@common/constants';
import { ApiDocs } from '@middleware/api-docs.decorator';
import { RequirePermission } from '@middleware/auth.decorators';
import { uuidPipe } from '@middleware/zod-validation.pipe';
import { LEAD_SUMMARY_API } from './lead-summary.constants';
import { LeadSummaryService } from './lead-summary.service';

@ApiTags(LEAD_SUMMARY_API.TAG)
@ApiBearerAuth()
@Controller(LEAD_SUMMARY_API.ROUTE)
export class LeadSummaryController {
  constructor(private readonly leadSummaryService: LeadSummaryService) {}

  @Get()
  @RequirePermission(PERMISSION.LEADS_VIEW)
  @ApiDocs({ summary: LEAD_SUMMARY_API.SUMMARY })
  get(@Param(LEAD_SUMMARY_API.ID, uuidPipe) id: string) {
    return this.leadSummaryService.get(id);
  }
}
