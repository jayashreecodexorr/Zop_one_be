import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { HTTP_STATUS, MESSAGES, PERMISSION } from '@common/constants';
import { ApiResult } from '@common/types/api.types';
import { ApiDocs } from '@middleware/api-docs.decorator';
import { RequirePermission } from '@middleware/auth.decorators';
import { uuidPipe, ZodValidationPipe } from '@middleware/zod-validation.pipe';
import {
  disableMemberSchema,
  inviteMemberSchema,
  reassignLeadsSchema,
  updateMemberSchema,
} from './dto/team.dto';
import { TeamAccessService } from './team-access.service';
import { TEAM_API } from './team.constants';
import { TeamService } from './team.service';
import type {
  DisableMemberDto,
  InviteMemberDto,
  ReassignLeadsDto,
  UpdateMemberDto,
} from './team.types';

const { SUMMARY } = TEAM_API;
const ok = <T>(data: T, message: string) => new ApiResult(data, message);

/** My team members; :id is the user id. Everything needs users.invite. */
@ApiTags(TEAM_API.TAG)
@ApiBearerAuth()
@RequirePermission(PERMISSION.USERS_INVITE)
@Controller(TEAM_API.ROUTE)
export class TeamController {
  constructor(
    private readonly teamService: TeamService,
    private readonly teamAccessService: TeamAccessService,
  ) {}

  @Get()
  @ApiDocs({ summary: SUMMARY.LIST })
  list() {
    return this.teamService.list();
  }

  @Post(TEAM_API.INVITES)
  @HttpCode(HTTP_STATUS.CREATED)
  @ApiDocs({ summary: SUMMARY.INVITE, body: inviteMemberSchema })
  invite(@Body(new ZodValidationPipe(inviteMemberSchema)) dto: InviteMemberDto) {
    return this.teamService.invite(dto);
  }

  @Patch(TEAM_API.BY_ID)
  @ApiDocs({ summary: SUMMARY.UPDATE, body: updateMemberSchema })
  async update(
    @Param(TEAM_API.ID, uuidPipe) id: string,
    @Body(new ZodValidationPipe(updateMemberSchema)) dto: UpdateMemberDto,
  ) {
    return ok(await this.teamService.update(id, dto), MESSAGES.SUCCESS.ACCESS_SAVED);
  }

  @Post(TEAM_API.RESEND)
  @HttpCode(HTTP_STATUS.OK)
  @ApiDocs({ summary: SUMMARY.RESEND })
  resend(@Param(TEAM_API.ID, uuidPipe) id: string) {
    return this.teamService.resend(id);
  }

  @Post(TEAM_API.DISABLE)
  @HttpCode(HTTP_STATUS.OK)
  @ApiDocs({ summary: SUMMARY.DISABLE, body: disableMemberSchema })
  async disable(
    @Param(TEAM_API.ID, uuidPipe) id: string,
    @Body(new ZodValidationPipe(disableMemberSchema)) dto: DisableMemberDto,
  ) {
    return ok(await this.teamAccessService.disable(id, dto), MESSAGES.SUCCESS.MEMBER_DEACTIVATED);
  }

  @Post(TEAM_API.ENABLE)
  @HttpCode(HTTP_STATUS.OK)
  @ApiDocs({ summary: SUMMARY.ENABLE })
  async enable(@Param(TEAM_API.ID, uuidPipe) id: string) {
    return ok(await this.teamAccessService.enable(id), MESSAGES.SUCCESS.MEMBER_ENABLED);
  }

  @Delete(TEAM_API.INVITE)
  @ApiDocs({ summary: SUMMARY.CANCEL })
  async cancel(@Param(TEAM_API.ID, uuidPipe) id: string) {
    return ok(await this.teamService.cancelInvite(id), MESSAGES.SUCCESS.INVITE_CANCELLED);
  }

  @Post(TEAM_API.REASSIGN)
  @HttpCode(HTTP_STATUS.OK)
  @ApiDocs({ summary: SUMMARY.REASSIGN, body: reassignLeadsSchema })
  async reassign(
    @Param(TEAM_API.ID, uuidPipe) id: string,
    @Body(new ZodValidationPipe(reassignLeadsSchema)) dto: ReassignLeadsDto,
  ) {
    const result = await this.teamAccessService.reassign(id, dto);
    return ok(result, `${result.moved}${MESSAGES.SUCCESS.LEADS_MOVED}`);
  }
}
