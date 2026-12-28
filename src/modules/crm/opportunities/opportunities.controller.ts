import { Controller, Get, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { PERMISSION } from '@common/constants';
import { ApiDocs } from '@middleware/api-docs.decorator';
import { RequirePermission } from '@middleware/auth.decorators';
import { ZodValidationPipe } from '@middleware/zod-validation.pipe';
import { boardSchema, lostSchema } from './dto/opportunities.dto';
import { OPPORTUNITIES_API } from './opportunities.constants';
import { OpportunitiesService } from './opportunities.service';
import type { BoardDto, LostDto } from './opportunities.types';

@ApiTags(OPPORTUNITIES_API.TAG)
@ApiBearerAuth()
@Controller(OPPORTUNITIES_API.ROUTE)
export class OpportunitiesController {
  constructor(private readonly opportunitiesService: OpportunitiesService) {}

  @Get()
  @RequirePermission(PERMISSION.LEADS_VIEW)
  @ApiDocs({ summary: OPPORTUNITIES_API.SUMMARY.BOARD, query: boardSchema })
  board(@Query(new ZodValidationPipe(boardSchema)) query: BoardDto) {
    return this.opportunitiesService.board(query);
  }

  @Get(OPPORTUNITIES_API.LOST)
  @RequirePermission(PERMISSION.LEADS_VIEW)
  @ApiDocs({ summary: OPPORTUNITIES_API.SUMMARY.LOST, query: lostSchema })
  lost(@Query(new ZodValidationPipe(lostSchema)) query: LostDto) {
    return this.opportunitiesService.lost(query);
  }
}
