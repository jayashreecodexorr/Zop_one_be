import { Body, Controller, Get, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { MESSAGES, PERMISSION } from '@common/constants';
import { ApiResult } from '@common/types/api.types';
import { ApiDocs } from '@middleware/api-docs.decorator';
import { RequirePermission } from '@middleware/auth.decorators';
import { ZodValidationPipe } from '@middleware/zod-validation.pipe';
import { createLeadSchema } from './dto/create-lead.dto';
import { leadStatsSchema, listLeadsSchema } from './dto/list-leads.dto';
import { LEAD_STATUS_ITEMS } from './lead-statuses.constants';
import { LEADS_API } from './leads.constants';
import { LeadsService } from './leads.service';
import type { CreateLeadDto, LeadStatsDto, LeadStatusItem, ListLeadsDto } from './leads.types';

@ApiTags(LEADS_API.TAG)
@ApiBearerAuth()
@Controller(LEADS_API.ROUTE)
export class LeadsController {
  constructor(private readonly leadsService: LeadsService) {}

  @Post()
  @RequirePermission(PERMISSION.LEADS_CREATE)
  @ApiDocs({ summary: LEADS_API.SUMMARY.CREATE, body: createLeadSchema })
  async create(@Body(new ZodValidationPipe(createLeadSchema)) dto: CreateLeadDto) {
    return new ApiResult(await this.leadsService.create(dto), MESSAGES.SUCCESS.CREATED);
  }

  @Get()
  @RequirePermission(PERMISSION.LEADS_VIEW)
  @ApiDocs({ summary: LEADS_API.SUMMARY.LIST, query: listLeadsSchema })
  list(@Query(new ZodValidationPipe(listLeadsSchema)) query: ListLeadsDto) {
    return this.leadsService.list(query);
  }

  /** Names only, so any logged-in user may read it. */
  @Get(LEADS_API.STATUSES)
  @ApiDocs({ summary: LEADS_API.SUMMARY.STATUSES })
  statuses(): readonly LeadStatusItem[] {
    return LEAD_STATUS_ITEMS;
  }

  @Get(LEADS_API.STATS)
  @RequirePermission(PERMISSION.LEADS_VIEW)
  @ApiDocs({ summary: LEADS_API.SUMMARY.STATS, query: leadStatsSchema })
  stats(@Query(new ZodValidationPipe(leadStatsSchema)) query: LeadStatsDto) {
    return this.leadsService.stats(query);
  }
}
