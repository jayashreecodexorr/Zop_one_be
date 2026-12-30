import { Body, Controller, Get, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { PERMISSION } from '@common/constants';
import { ApiDocs } from '@middleware/api-docs.decorator';
import { RequirePermission } from '@middleware/auth.decorators';
import { ZodValidationPipe } from '@middleware/zod-validation.pipe';
import { addOptionSchema } from './dto/lead-options.dto';
import { LEAD_OPTIONS_API } from './lead-options.constants';
import { LeadOptionsService } from './lead-options.service';
import type { AddOptionDto } from './lead-options.types';

@ApiTags(LEAD_OPTIONS_API.TAG)
@ApiBearerAuth()
@Controller(LEAD_OPTIONS_API.ROUTE)
export class LeadOptionsController {
  constructor(private readonly leadOptionsService: LeadOptionsService) {}

  /** Names only, so any logged-in user of the dealership may read it. */
  @Get()
  @ApiDocs({ summary: LEAD_OPTIONS_API.SUMMARY.LIST })
  lists() {
    return this.leadOptionsService.lists();
  }

  @Post()
  @RequirePermission(PERMISSION.LEADS_CREATE, PERMISSION.LEADS_UPDATE)
  @ApiDocs({ summary: LEAD_OPTIONS_API.SUMMARY.ADD, body: addOptionSchema })
  add(@Body(new ZodValidationPipe(addOptionSchema)) dto: AddOptionDto) {
    return this.leadOptionsService.add(dto);
  }
}
