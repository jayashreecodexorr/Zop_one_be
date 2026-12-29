import { Body, Controller, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { MESSAGES, PERMISSION } from '@common/constants';
import { ApiResult } from '@common/types/api.types';
import { ApiDocs } from '@middleware/api-docs.decorator';
import { RequirePermission } from '@middleware/auth.decorators';
import { uuidPipe, ZodValidationPipe } from '@middleware/zod-validation.pipe';
import { CUSTOMERS_API } from './customers.constants';
import { CustomersService } from './customers.service';
import type { CreatePreferenceDto, ListCustomersDto, UpdateCustomerDto } from './customers.types';
import { listCustomersSchema } from './dto/customer.dto';
import { createPreferenceSchema, updateCustomerSchema } from './dto/customer-edit.dto';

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

  @Patch(CUSTOMERS_API.BY_ID)
  @RequirePermission(PERMISSION.LEADS_UPDATE)
  @ApiDocs({ summary: CUSTOMERS_API.SUMMARY.UPDATE, body: updateCustomerSchema })
  async update(
    @Param(CUSTOMERS_API.ID, uuidPipe) id: string,
    @Body(new ZodValidationPipe(updateCustomerSchema)) dto: UpdateCustomerDto,
  ) {
    return new ApiResult(await this.customersService.update(id, dto), MESSAGES.SUCCESS.SAVED);
  }

  @Get(CUSTOMERS_API.PREFERENCES)
  @ApiDocs({ summary: CUSTOMERS_API.SUMMARY.PREFERENCES })
  preferences(@Param(CUSTOMERS_API.ID, uuidPipe) id: string) {
    return this.customersService.preferences(id);
  }

  @Post(CUSTOMERS_API.PREFERENCES)
  @RequirePermission(PERMISSION.LEADS_UPDATE)
  @ApiDocs({ summary: CUSTOMERS_API.SUMMARY.ADD_PREFERENCE, body: createPreferenceSchema })
  async addPreference(
    @Param(CUSTOMERS_API.ID, uuidPipe) id: string,
    @Body(new ZodValidationPipe(createPreferenceSchema)) dto: CreatePreferenceDto,
  ) {
    const history = await this.customersService.addPreference(id, dto);
    return new ApiResult(history, MESSAGES.SUCCESS.SAVED);
  }
}
