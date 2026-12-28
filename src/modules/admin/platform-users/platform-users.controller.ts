import { Body, Controller, Get, HttpCode, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { HTTP_STATUS, MESSAGES, PERMISSION } from '@common/constants';
import { ApiResult } from '@common/types/api.types';
import type { RequestUser } from '@common/types/request-user.types';
import { ApiDocs } from '@middleware/api-docs.decorator';
import { CurrentUser, RequirePermission } from '@middleware/auth.decorators';
import { uuidPipe, ZodValidationPipe } from '@middleware/zod-validation.pipe';
import {
  createPlatformUserSchema,
  listPlatformUsersSchema,
  platformUserStatusSchema,
} from './dto/platform-user.dto';
import { PLATFORM_USERS_API } from './platform-users.constants';
import { PlatformUsersService } from './platform-users.service';
import type {
  CreatePlatformUserDto,
  ListPlatformUsersDto,
  PlatformUserStatusDto,
} from './platform-users.types';

const { SUCCESS } = MESSAGES;

@ApiTags(PLATFORM_USERS_API.TAG)
@ApiBearerAuth()
@RequirePermission(PERMISSION.PLATFORM_USERS_MANAGE)
@Controller(PLATFORM_USERS_API.ROUTE)
export class PlatformUsersController {
  constructor(private readonly platformUsersService: PlatformUsersService) {}

  @Get()
  @RequirePermission(PERMISSION.PLATFORM_USERS_VIEW)
  @ApiDocs({ summary: PLATFORM_USERS_API.SUMMARY.LIST, query: listPlatformUsersSchema })
  list(@Query(new ZodValidationPipe(listPlatformUsersSchema)) query: ListPlatformUsersDto) {
    return this.platformUsersService.list(query);
  }

  @Post()
  @ApiDocs({ summary: PLATFORM_USERS_API.SUMMARY.CREATE, body: createPlatformUserSchema })
  async create(@Body(new ZodValidationPipe(createPlatformUserSchema)) dto: CreatePlatformUserDto) {
    const { user, emailSent } = await this.platformUsersService.create(dto);
    return new ApiResult(user, emailSent ? SUCCESS.CREATED : SUCCESS.INVITE_NOT_SENT);
  }

  @Patch(PLATFORM_USERS_API.STATUS)
  @ApiDocs({ summary: PLATFORM_USERS_API.SUMMARY.STATUS, body: platformUserStatusSchema })
  async setStatus(
    @Param(PLATFORM_USERS_API.ID, uuidPipe) id: string,
    @Body(new ZodValidationPipe(platformUserStatusSchema)) { status }: PlatformUserStatusDto,
    @CurrentUser() actor: RequestUser,
  ) {
    const user = await this.platformUsersService.setStatus(actor.userId, id, status);
    return new ApiResult(user, SUCCESS.UPDATED);
  }

  @Post(PLATFORM_USERS_API.RESEND_INVITE)
  @HttpCode(HTTP_STATUS.OK)
  @ApiDocs({ summary: PLATFORM_USERS_API.SUMMARY.RESEND_INVITE })
  async resendInvite(@Param(PLATFORM_USERS_API.ID, uuidPipe) id: string) {
    const emailSent = await this.platformUsersService.resendInvite(id);
    return new ApiResult({ emailSent }, emailSent ? SUCCESS.INVITE_SENT : SUCCESS.INVITE_NOT_SENT);
  }
}
