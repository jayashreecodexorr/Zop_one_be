import { Injectable } from '@nestjs/common';
import { ERROR_CODE, MESSAGES } from '@common/constants';
import { AppException } from '@common/utils/app.exception';
import { TenantContext } from '@middleware/tenant-context';
import { AUDIT_ACTION, AUDIT_ENTITY } from '@modules/audit/audit.constants';
import { AuditService } from '@modules/audit/audit.service';
import { TeamRepository } from './team.repository';
import type { TeamDto, TeamItem } from './team.types';
import { TeamsRepository } from './teams.repository';

/** Teams of the dealership: unique name, active or invited members, a lead among them. */
@Injectable()
export class TeamsService {
  constructor(
    private readonly teamsRepository: TeamsRepository,
    private readonly teamRepository: TeamRepository,
    private readonly auditService: AuditService,
    private readonly context: TenantContext,
  ) {}

  async save(dto: TeamDto, id?: string): Promise<TeamItem> {
    if (id && !(await this.teamsRepository.exists(id))) {
      throw new AppException(ERROR_CODE.NOT_FOUND);
    }
    if (await this.teamsRepository.isNameTaken(dto.name, id)) {
      throw new AppException(ERROR_CODE.ALREADY_EXISTS, MESSAGES.DETAIL.TEAM_NAME_USED);
    }
    const membershipIds = await this.teamRepository.liveMembershipIds(dto.memberIds);
    if (membershipIds.length !== dto.memberIds.length) {
      throw new AppException(ERROR_CODE.VALIDATION_FAILED, MESSAGES.DETAIL.MEMBER_INVALID);
    }
    const team = await this.teamsRepository.save(dto, membershipIds, id);
    await this.auditService.record({
      action: id ? AUDIT_ACTION.UPDATE : AUDIT_ACTION.CREATE,
      entity: AUDIT_ENTITY.TEAM,
      entityId: team.id,
      dealerId: this.context.dealerId,
      after: { ...dto },
    });
    return team;
  }
}
