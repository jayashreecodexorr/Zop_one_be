import { Body, Controller, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { MESSAGES, PERMISSION } from '@common/constants';
import { ApiResult } from '@common/types/api.types';
import type { RequestUser } from '@common/types/request-user.types';
import { ApiDocs } from '@middleware/api-docs.decorator';
import { CurrentUser, RequirePermission } from '@middleware/auth.decorators';
import { ZodValidationPipe } from '@middleware/zod-validation.pipe';
import { API_KEYS_API } from './api-keys.constants';
import { ApiKeysService } from './api-keys.service';
import type { CreateApiKeyDto } from './api-keys.types';
import { createApiKeySchema } from './dto/create-api-key.dto';

@ApiTags(API_KEYS_API.TAG)
@ApiBearerAuth()
@RequirePermission(PERMISSION.INTEGRATIONS_MANAGE)
@Controller(API_KEYS_API.ROUTE)
export class ApiKeysController {
  constructor(private readonly apiKeysService: ApiKeysService) {}

  @Post()
  @ApiDocs({ summary: API_KEYS_API.SUMMARY.CREATE, body: createApiKeySchema })
  async create(
    @Body(new ZodValidationPipe(createApiKeySchema)) dto: CreateApiKeyDto,
    @CurrentUser() user: RequestUser,
  ) {
    return new ApiResult(await this.apiKeysService.create(user, dto), MESSAGES.SUCCESS.CREATED);
  }
}
