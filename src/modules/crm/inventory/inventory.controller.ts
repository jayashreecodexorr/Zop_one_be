import { Controller, Get, Param, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { PERMISSION } from '@common/constants';
import { ApiDocs } from '@middleware/api-docs.decorator';
import { RequirePermission } from '@middleware/auth.decorators';
import { uuidPipe, ZodValidationPipe } from '@middleware/zod-validation.pipe';
import { listVehiclesSchema } from './dto/list-vehicles.dto';
import { INVENTORY_API } from './inventory.constants';
import { InventoryService } from './inventory.service';
import type { ListVehiclesDto } from './inventory.types';

@ApiTags(INVENTORY_API.TAG)
@ApiBearerAuth()
@Controller(INVENTORY_API.ROUTE)
export class InventoryController {
  constructor(private readonly inventoryService: InventoryService) {}

  /** Leads pick their vehicles of interest from here, so it needs leads.view. */
  @Get()
  @RequirePermission(PERMISSION.LEADS_VIEW)
  @ApiDocs({ summary: INVENTORY_API.SUMMARY.LIST, query: listVehiclesSchema })
  list(@Query(new ZodValidationPipe(listVehiclesSchema)) query: ListVehiclesDto) {
    return this.inventoryService.list(query);
  }

  @Get(INVENTORY_API.COUNTS)
  @RequirePermission(PERMISSION.LEADS_VIEW)
  @ApiDocs({ summary: INVENTORY_API.SUMMARY.COUNTS })
  summary() {
    return this.inventoryService.summary();
  }

  @Get(INVENTORY_API.BY_ID)
  @RequirePermission(PERMISSION.LEADS_VIEW)
  @ApiDocs({ summary: INVENTORY_API.SUMMARY.DETAIL })
  detail(@Param(INVENTORY_API.ID, uuidPipe) id: string) {
    return this.inventoryService.detail(id);
  }
}
