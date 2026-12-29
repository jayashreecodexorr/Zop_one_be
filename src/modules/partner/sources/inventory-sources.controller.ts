import { Body, Controller, Get, Param, Patch, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { MESSAGES, PERMISSION } from '@common/constants';
import { ApiResult } from '@common/types/api.types';
import { ApiDocs } from '@middleware/api-docs.decorator';
import { RequirePermission } from '@middleware/auth.decorators';
import { uuidPipe, ZodValidationPipe } from '@middleware/zod-validation.pipe';
import { listRecordsSchema, updateSourceSchema } from './dto/inventory-source.dto';
import { INVENTORY_SOURCES_API } from './inventory-sources.constants';
import { InventorySourcesService } from './inventory-sources.service';
import type { ListRecordsDto, UpdateSourceDto } from './inventory-sources.types';

@ApiTags(INVENTORY_SOURCES_API.TAG)
@ApiBearerAuth()
@RequirePermission(PERMISSION.INTEGRATIONS_MANAGE)
@Controller(INVENTORY_SOURCES_API.ROUTE)
export class InventorySourcesController {
  constructor(private readonly sourcesService: InventorySourcesService) {}

  @Get()
  @ApiDocs({ summary: INVENTORY_SOURCES_API.SUMMARY.LIST })
  list() {
    return this.sourcesService.list();
  }

  @Patch(INVENTORY_SOURCES_API.BY_ID)
  @ApiDocs({ summary: INVENTORY_SOURCES_API.SUMMARY.UPDATE, body: updateSourceSchema })
  async update(
    @Param(INVENTORY_SOURCES_API.ID, uuidPipe) id: string,
    @Body(new ZodValidationPipe(updateSourceSchema)) dto: UpdateSourceDto,
  ) {
    return new ApiResult(await this.sourcesService.update(id, dto), MESSAGES.SUCCESS.UPDATED);
  }

  @Get(INVENTORY_SOURCES_API.FIELDS)
  @ApiDocs({ summary: INVENTORY_SOURCES_API.SUMMARY.FIELDS })
  fields(@Param(INVENTORY_SOURCES_API.ID, uuidPipe) id: string) {
    return this.sourcesService.fields(id);
  }

  @Get(INVENTORY_SOURCES_API.RECORDS)
  @ApiDocs({ summary: INVENTORY_SOURCES_API.SUMMARY.RECORDS, query: listRecordsSchema })
  records(
    @Param(INVENTORY_SOURCES_API.ID, uuidPipe) id: string,
    @Query(new ZodValidationPipe(listRecordsSchema)) query: ListRecordsDto,
  ) {
    return this.sourcesService.records(id, query);
  }
}
