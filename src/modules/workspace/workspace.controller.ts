import { Body, Controller, Get, HttpCode, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { HTTP_STATUS, MESSAGES } from '@common/constants';
import { ApiResult } from '@common/types/api.types';
import type { RequestUser } from '@common/types/request-user.types';
import { ApiDocs } from '@middleware/api-docs.decorator';
import { CurrentUser } from '@middleware/auth.decorators';
import { ZodValidationPipe } from '@middleware/zod-validation.pipe';
import { AccountsService } from './accounts.service';
import { linkAccountSchema, switchAccountSchema } from './dto/accounts.dto';
import { WORKSPACE_API } from './workspace.constants';
import { WorkspaceService } from './workspace.service';
import type { LinkAccountDto, SwitchAccountDto } from './workspace.types';

@ApiTags(WORKSPACE_API.TAG)
@ApiBearerAuth()
@Controller(WORKSPACE_API.ROUTE)
export class WorkspaceController {
  constructor(
    private readonly workspaceService: WorkspaceService,
    private readonly accountsService: AccountsService,
  ) {}

  @Get(WORKSPACE_API.GET)
  @ApiDocs({ summary: WORKSPACE_API.SUMMARY.GET })
  get(@CurrentUser() user: RequestUser) {
    return this.workspaceService.get(user);
  }

  @Get(WORKSPACE_API.ACCOUNTS)
  @ApiDocs({ summary: WORKSPACE_API.SUMMARY.ACCOUNTS })
  accounts(@CurrentUser() user: RequestUser) {
    return this.accountsService.list(user);
  }

  @Post(WORKSPACE_API.LINK)
  @HttpCode(HTTP_STATUS.OK)
  @ApiDocs({ summary: WORKSPACE_API.SUMMARY.LINK, body: linkAccountSchema })
  async link(
    @Body(new ZodValidationPipe(linkAccountSchema)) dto: LinkAccountDto,
    @CurrentUser() user: RequestUser,
  ) {
    const result = await this.accountsService.link(user, dto);
    return new ApiResult(result, MESSAGES.SUCCESS.ACCOUNT_LINKED);
  }

  @Post(WORKSPACE_API.SWITCH)
  @HttpCode(HTTP_STATUS.OK)
  @ApiDocs({ summary: WORKSPACE_API.SUMMARY.SWITCH, body: switchAccountSchema })
  async switch(
    @Body(new ZodValidationPipe(switchAccountSchema)) dto: SwitchAccountDto,
    @CurrentUser() user: RequestUser,
  ) {
    const result = await this.accountsService.switch(user, dto);
    return new ApiResult(result, MESSAGES.SUCCESS.ACCOUNT_SWITCHED);
  }
}
