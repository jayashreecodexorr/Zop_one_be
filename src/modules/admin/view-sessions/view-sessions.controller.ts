import { Body, Controller, Delete, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { MESSAGES, PERMISSION } from '@common/constants';
import { ApiResult } from '@common/types/api.types';
import type { RequestUser } from '@common/types/request-user.types';
import { ApiDocs } from '@middleware/api-docs.decorator';
import { AllowInView, CurrentUser, RequirePermission } from '@middleware/auth.decorators';
import { ZodValidationPipe } from '@middleware/zod-validation.pipe';
import { startViewSessionSchema } from './dto/start-view-session.dto';
import { VIEW_SESSIONS_API } from './view-sessions.constants';
import { ViewSessionsService } from './view-sessions.service';
import type { StartViewSessionDto } from './view-sessions.types';

@ApiTags(VIEW_SESSIONS_API.TAG)
@ApiBearerAuth()
@AllowInView()
@Controller(VIEW_SESSIONS_API.ROUTE)
export class ViewSessionsController {
  constructor(private readonly viewSessionsService: ViewSessionsService) {}

  @Post()
  @RequirePermission(PERMISSION.TENANTS_VIEW)
  @ApiDocs({ summary: VIEW_SESSIONS_API.SUMMARY.START, body: startViewSessionSchema })
  async start(
    @Body(new ZodValidationPipe(startViewSessionSchema)) dto: StartViewSessionDto,
    @CurrentUser() user: RequestUser,
  ) {
    return new ApiResult(
      await this.viewSessionsService.start(user, dto),
      MESSAGES.SUCCESS.VIEW_STARTED,
    );
  }

  @Delete(VIEW_SESSIONS_API.CURRENT)
  @ApiDocs({ summary: VIEW_SESSIONS_API.SUMMARY.END })
  async end(@CurrentUser() user: RequestUser) {
    return new ApiResult(await this.viewSessionsService.end(user), MESSAGES.SUCCESS.VIEW_ENDED);
  }
}
