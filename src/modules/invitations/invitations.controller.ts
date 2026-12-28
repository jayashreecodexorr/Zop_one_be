import { Body, Controller, Get, HttpCode, Param, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { HTTP_STATUS, MESSAGES } from '@common/constants';
import { ApiResult } from '@common/types/api.types';
import { ApiDocs } from '@middleware/api-docs.decorator';
import { Public } from '@middleware/auth.decorators';
import { ZodValidationPipe } from '@middleware/zod-validation.pipe';
import { acceptInviteSchema, inviteTokenSchema } from './dto/accept-invite.dto';
import { INVITATIONS_API } from './invitations.constants';
import { InvitationsService } from './invitations.service';
import type { AcceptInviteDto } from './invitations.types';

@ApiTags(INVITATIONS_API.TAG)
@Public()
@Controller(INVITATIONS_API.ROUTE)
export class InvitationsController {
  constructor(private readonly invitationsService: InvitationsService) {}

  @Get(INVITATIONS_API.GET)
  @ApiDocs({ summary: INVITATIONS_API.SUMMARY.GET })
  get(@Param(INVITATIONS_API.TOKEN, new ZodValidationPipe(inviteTokenSchema)) token: string) {
    return this.invitationsService.get(token);
  }

  @Post(INVITATIONS_API.ACCEPT)
  @HttpCode(HTTP_STATUS.OK)
  @ApiDocs({ summary: INVITATIONS_API.SUMMARY.ACCEPT, body: acceptInviteSchema })
  async accept(@Body(new ZodValidationPipe(acceptInviteSchema)) dto: AcceptInviteDto) {
    await this.invitationsService.accept(dto);
    return new ApiResult(null, MESSAGES.SUCCESS.INVITE_ACCEPTED);
  }
}
