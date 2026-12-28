import { Injectable } from '@nestjs/common';
import { ERROR_CODE } from '@common/constants';
import type { RequestUser } from '@common/types/request-user.types';
import { AppException } from '@common/utils/app.exception';
import { AUDIT_ACTION, AUDIT_ENTITY } from '@modules/audit/audit.constants';
import { AuditService } from '@modules/audit/audit.service';
import type { AuditAction } from '@modules/audit/audit.types';
import type { ActiveView, LoginResult } from '@modules/auth/auth.types';
import { SessionService } from '@modules/auth/session.service';
import { ViewSessionsRepository } from './view-sessions.repository';
import type { StartViewSessionDto } from './view-sessions.types';

@Injectable()
export class ViewSessionsService {
  constructor(
    private readonly viewSessionsRepository: ViewSessionsRepository,
    private readonly sessionService: SessionService,
    private readonly auditService: AuditService,
  ) {}

  /** Works from the Master Panel and from another view, which then ends. */
  async start(user: RequestUser, { dealerId: id }: StartViewSessionDto): Promise<LoginResult> {
    const platformRoleId = this.platformRoleOf(user);
    const dealerId = await this.viewSessionsRepository.findDealerId(id);
    if (!platformRoleId || !dealerId) {
      throw new AppException(platformRoleId ? ERROR_CODE.NOT_FOUND : ERROR_CODE.FORBIDDEN);
    }
    const view =
      (await this.viewSessionsRepository.findActive(user.userId, dealerId)) ??
      (await this.open(user.userId, dealerId));
    if (user.viewSessionId && user.viewSessionId !== view.id) {
      await this.viewSessionsRepository.end(user.viewSessionId, user.userId);
    }
    return this.sessionService.rescope(
      user,
      await this.sessionService.viewScope(platformRoleId, view),
    );
  }

  async end(user: RequestUser): Promise<LoginResult> {
    const { userId, viewSessionId, platformRoleId, dealerId } = user;
    if (user.type !== 'view' || !viewSessionId || !platformRoleId) {
      throw new AppException(ERROR_CODE.INVALID_STATE);
    }
    await this.viewSessionsRepository.end(viewSessionId, userId);
    await this.record(AUDIT_ACTION.VIEW_END, viewSessionId, dealerId);
    return this.sessionService.rescope(user, this.sessionService.platformScope(platformRoleId));
  }

  private async open(userId: string, dealerId: string): Promise<ActiveView> {
    const view = await this.viewSessionsRepository.create(userId, dealerId);
    await this.record(AUDIT_ACTION.VIEW_START, view.id, view.dealerId);
    return view;
  }

  /** The super admin's own role, from a Master Panel token or from a view. */
  private platformRoleOf({ type, roleId, platformRoleId }: RequestUser): string | null {
    if (type === 'platform') {
      return roleId;
    }
    return type === 'view' ? platformRoleId : null;
  }

  private record(action: AuditAction, viewId: string, dealerId: string | null): Promise<void> {
    return this.auditService.record({
      action,
      entity: AUDIT_ENTITY.TENANT,
      entityId: viewId,
      dealerId,
    });
  }
}
