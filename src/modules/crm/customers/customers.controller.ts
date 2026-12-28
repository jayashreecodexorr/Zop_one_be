import { Controller, Get, Param, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { PERMISSION } from '@common/constants';
import { ApiDocs } from '@middleware/api-docs.decorator';
import { RequirePermission } from '@middleware/auth.decorators';
import { uuidPipe, ZodValidationPipe } from '@middleware/zod-validation.pipe';
import { CUSTOMERS_API } from './customers.constants';
import { CustomersService } from './customers.service';
import type { ListCustomersDto } from './customers.types';
import { listCustomersSchema } from './dto/customer.dto';

@ApiTags(CUSTOMERS_API.TAG)
@ApiBearerAuth()
@RequirePermission(PERMISSION.LEADS_VIEW)
@Controller(CUSTOMERS_API.ROUTE)
export class CustomersController {
  constructor(private readonly customersService: CustomersService) {}

  @Get()
  @ApiDocs({ summary: CUSTOMERS_API.SUMMARY.LIST, query: listCustomersSchema })
  list(@Query(new ZodValidationPipe(listCustomersSchema)) query: ListCustomersDto) {
    return this.customersService.list(query);
  }

  @Get(CUSTOMERS_API.BY_ID)
  @ApiDocs({ summary: CUSTOMERS_API.SUMMARY.DETAIL })
  detail(@Param(CUSTOMERS_API.ID, uuidPipe) id: string) {
    return this.customersService.detail(id);
  }
}
