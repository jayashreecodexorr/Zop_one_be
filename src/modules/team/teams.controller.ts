import { Body, Controller, HttpCode, Param, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { HTTP_STATUS, MESSAGES, PERMISSION } from '@common/constants';
import { ApiResult } from '@common/types/api.types';
import { ApiDocs } from '@middleware/api-docs.decorator';
import { RequirePermission } from '@middleware/auth.decorators';
import { uuidPipe, ZodValidationPipe } from '@middleware/zod-validation.pipe';
import { teamSchema } from './dto/team.dto';
import { TEAMS_API } from './team.constants';
import type { TeamDto } from './team.types';
import { TeamsService } from './teams.service';

@ApiTags(TEAMS_API.TAG)
@ApiBearerAuth()
@RequirePermission(PERMISSION.USERS_INVITE)
@Controller(TEAMS_API.ROUTE)
export class TeamsController {
  constructor(private readonly teamsService: TeamsService) {}

  @Post()
  @HttpCode(HTTP_STATUS.CREATED)
  @ApiDocs({ summary: TEAMS_API.SUMMARY.CREATE, body: teamSchema })
  async create(@Body(new ZodValidationPipe(teamSchema)) dto: TeamDto) {
    return new ApiResult(await this.teamsService.save(dto), MESSAGES.SUCCESS.TEAM_SAVED);
  }

  @Patch(TEAMS_API.BY_ID)
  @ApiDocs({ summary: TEAMS_API.SUMMARY.UPDATE, body: teamSchema })
  async update(
    @Param(TEAMS_API.ID, uuidPipe) id: string,
    @Body(new ZodValidationPipe(teamSchema)) dto: TeamDto,
  ) {
    return new ApiResult(await this.teamsService.save(dto, id), MESSAGES.SUCCESS.TEAM_SAVED);
  }
}
