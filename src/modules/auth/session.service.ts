import { Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { RoleLevel, TenantStatus, UserStatus } from '@prisma/client';
import { ERROR_CODE, LIMITS } from '@common/constants';
import type { AccessScope, RequestUser } from '@common/types/request-user.types';
import { AppException } from '@common/utils/app.exception';
import { expiresIn, generateToken, hashToken } from '@common/utils/token.util';
import { RolesService } from '@modules/roles/roles.service';
import { ended } from './session-end.util';
import { SessionRepository } from './session.repository';
import type {
  AccessMembership,
  ActiveView,
  ClientInfo,
  LoginResult,
  SessionPointer,
  TokenPair,
} from './auth.types';

const HOME: SessionPointer = { dealerId: null, viewSessionId: null, actingUserId: null };

const pointerOf = ({ dealerId, viewSessionId, actingUserId }: AccessScope): SessionPointer => ({
  dealerId,
  viewSessionId,
  actingUserId,
});

/** A link that cannot be used any more sends the device back to its own login. */
const unlessLinkError = (error: unknown): null => {
  if (error instanceof AppException) {
    return null;
  }
  throw error;
};

/** Builds tokens. What a token may reach is always read again from the database. */
@Injectable()
export class SessionService {
  constructor(
    private readonly sessionRepository: SessionRepository,
    private readonly jwtService: JwtService,
    private readonly rolesService: RolesService,
  ) {}

  /** With a dealership the device opens there (an accepted invite), else in the one used last. */
  async start(
    userId: string,
    client: ClientInfo,
    dealerId: string | null = null,
  ): Promise<TokenPair> {
    const scope = await this.resolve(userId, { ...HOME, dealerId });
    const refreshToken = generateToken();
    const sessionId = await this.sessionRepository.create({
      ...client,
      ...pointerOf(scope),
      userId,
      tokenHash: hashToken(refreshToken),
      expiresAt: expiresIn(LIMITS.REFRESH_TOKEN_SECONDS),
    });
    await this.sessionRepository.markUsed(userId, scope.dealerId, true);
    return { accessToken: await this.sign(userId, sessionId, scope), refreshToken };
  }

  /** A deactivated dealership, ended view or broken link is noticed here, so within one access token lifetime. */
  async refresh(oldToken: string | undefined, client: ClientInfo): Promise<TokenPair> {
    const oldTokenHash = hashToken(oldToken ?? '');
    const session = oldToken ? await this.sessionRepository.findActive(oldTokenHash) : null;
    if (!session) {
      const reason = oldToken ? await this.sessionRepository.findEndReason(oldTokenHash) : null;
      throw reason ? ended(reason) : new AppException(ERROR_CODE.AUTH_INVALID);
    }
    const scope = await this.resolve(session.userId, session);
    const refreshToken = generateToken();
    const isRotated = await this.sessionRepository.rotate(oldTokenHash, {
      ...client,
      ...pointerOf(scope),
      tokenHash: hashToken(refreshToken),
      expiresAt: expiresIn(LIMITS.REFRESH_TOKEN_SECONDS),
    });
    if (!isRotated) {
      throw new AppException(ERROR_CODE.AUTH_INVALID);
    }
    return { accessToken: await this.sign(session.userId, session.id, scope), refreshToken };
  }

  async logout(refreshToken: string | undefined): Promise<void> {
    if (refreshToken) {
      await this.sessionRepository.revoke(hashToken(refreshToken));
    }
  }

  /** Moves the device of the token to a dealership, a linked account, a view or the Master Panel. */
  async rescope(
    { userId, sessionId, originUserId }: RequestUser,
    scope: AccessScope,
  ): Promise<LoginResult> {
    const sessionUserId = originUserId ?? userId;
    if (!(await this.sessionRepository.setPointer(sessionId, pointerOf(scope)))) {
      throw new AppException(ERROR_CODE.AUTH_INVALID);
    }
    await this.sessionRepository.markUsed(
      scope.actingUserId ?? sessionUserId,
      scope.type === 'tenant' ? scope.dealerId : null,
      false,
    );
    return {
      accessToken: await this.sign(sessionUserId, sessionId, scope),
      expiresIn: LIMITS.ACCESS_TOKEN_SECONDS,
    };
  }

  /** Where the user lands after logging in. */
  homeScope(userId: string): Promise<AccessScope> {
    return this.resolve(userId, HOME);
  }

  /** The dealership of a linked account, with the linked user's role. */
  async linkedScope(originUserId: string, linkedUserId: string): Promise<AccessScope> {
    const link = await this.sessionRepository.findLink(originUserId, linkedUserId);
    if (!link) {
      throw new AppException(ERROR_CODE.FORBIDDEN);
    }
    const { linkedUser, linkedDealerId } = link;
    const membership = linkedUser.memberships.find(({ dealerId }) => dealerId === linkedDealerId);
    if (
      linkedUser.status !== UserStatus.ACTIVE ||
      membership?.tenant?.status !== TenantStatus.ACTIVE
    ) {
      throw new AppException(ERROR_CODE.TENANT_SUSPENDED);
    }
    if (link.credentialVersion !== linkedUser.credentialVersion) {
      throw new AppException(ERROR_CODE.LINK_REAUTH_REQUIRED, { email: linkedUser.email });
    }
    return this.tenantScope(membership, linkedUserId);
  }

  /** In a view the super admin reads like the Owner and keeps the own role for the Master Panel. */
  async viewScope(platformRoleId: string, { id, dealerId }: ActiveView): Promise<AccessScope> {
    const owner = await this.rolesService.getLockedRole(RoleLevel.TENANT);
    return {
      type: 'view',
      roleId: owner.id,
      dealerId,
      platformRoleId,
      viewSessionId: id,
      actingUserId: null,
    };
  }

  platformScope(roleId: string): AccessScope {
    return {
      type: 'platform',
      roleId,
      dealerId: null,
      platformRoleId: null,
      viewSessionId: null,
      actingUserId: null,
    };
  }

  tenantScope(
    { roleId, dealerId }: Pick<AccessMembership, 'roleId' | 'dealerId'>,
    actingUserId: string | null = null,
  ): AccessScope {
    return {
      type: 'tenant',
      roleId,
      dealerId,
      platformRoleId: null,
      viewSessionId: null,
      actingUserId,
    };
  }

  /** Keeps the device where it was when still allowed, otherwise picks its home. */
  private async resolve(userId: string, pointer: SessionPointer): Promise<AccessScope> {
    const access = await this.sessionRepository.findAccess(userId);
    if (access?.status !== UserStatus.ACTIVE) {
      throw new AppException(ERROR_CODE.ACCOUNT_INACTIVE);
    }
    const linked = pointer.actingUserId
      ? await this.linkedScope(userId, pointer.actingUserId).catch(unlessLinkError)
      : null;
    if (linked) {
      return linked;
    }
    const platform = access.memberships.find(({ dealerId }) => dealerId === null);
    const view =
      platform && pointer.viewSessionId
        ? await this.sessionRepository.findActiveView(pointer.viewSessionId, userId)
        : null;
    if (platform && view) {
      return this.viewScope(platform.roleId, view);
    }
    const usable = access.memberships.filter(
      ({ tenant }) => tenant?.status === TenantStatus.ACTIVE,
    );
    const current = usable.find(({ dealerId }) => dealerId === pointer.dealerId);
    const home = current ?? (platform ? undefined : usable[0]);
    if (home) {
      return this.tenantScope(home);
    }
    if (platform) {
      return this.platformScope(platform.roleId);
    }
    const isSuspended = access.memberships.length > 0;
    throw new AppException(isSuspended ? ERROR_CODE.TENANT_SUSPENDED : ERROR_CODE.ACCOUNT_INACTIVE);
  }

  /** In a linked account the token's user is the linked one and originUserId the login of the device. */
  private sign(sessionUserId: string, sessionId: string, scope: AccessScope): Promise<string> {
    const { actingUserId, ...rest } = scope;
    const payload: RequestUser = {
      ...rest,
      userId: actingUserId ?? sessionUserId,
      sessionId,
      originUserId: actingUserId ? sessionUserId : null,
    };
    return this.jwtService.signAsync(payload);
  }
}
