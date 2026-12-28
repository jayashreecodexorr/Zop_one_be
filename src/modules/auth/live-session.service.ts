import { Injectable } from '@nestjs/common';
import { MembershipStatus, SessionEndReason } from '@prisma/client';
import { ERROR_CODE } from '@common/constants';
import type { RequestUser } from '@common/types/request-user.types';
import { AppException } from '@common/utils/app.exception';
import { ended } from './session-end.util';
import { SessionRepository } from './session.repository';

/** The live side of sessions: what every request checks, and ending a member's sessions. */
@Injectable()
export class LiveSessionService {
  constructor(private readonly sessionRepository: SessionRepository) {}

  /**
   * Runs on every request: a logged-out or ended device stops at once, and a dealership token takes
   * the member's role of now, so a changed role or its edited permissions count from the next request.
   */
  async checkLive(user: RequestUser): Promise<RequestUser> {
    const dealerId = user.type === 'tenant' ? user.dealerId : null;
    const { session, membership } = await this.sessionRepository.findLive(
      user.sessionId,
      user.userId,
      dealerId,
    );
    if (!session || session.revokedAt) {
      throw session?.endReason
        ? ended(session.endReason)
        : new AppException(ERROR_CODE.AUTH_INVALID);
    }
    if (!dealerId) {
      return user;
    }
    if (membership?.status !== MembershipStatus.ACTIVE) {
      throw ended(SessionEndReason.disabled);
    }
    return { ...user, roleId: membership.roleId };
  }

  /** Signs a member out of the dealership on every device; the next request says why. */
  endSessions(dealerId: string, userId: string, reason: SessionEndReason): Promise<void> {
    return this.sessionRepository.endFor(dealerId, userId, reason);
  }
}
