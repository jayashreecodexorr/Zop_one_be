import { Injectable, type CanActivate, type ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService, TokenExpiredError } from '@nestjs/jwt';
import { ERROR_CODE } from '@common/constants';
import type { AppRequest, RequestUser } from '@common/types/request-user.types';
import { AppException } from '@common/utils/app.exception';
import { IS_PUBLIC_KEY } from '@middleware/auth.decorators';
import { TenantContext } from '@middleware/tenant-context';
import { LiveSessionService } from '@modules/auth/live-session.service';

const BEARER = 'Bearer';

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly jwtService: JwtService,
    private readonly tenantContext: TenantContext,
    private readonly liveSessionService: LiveSessionService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const targets = [context.getHandler(), context.getClass()];
    if (this.reflector.getAllAndOverride<boolean | undefined>(IS_PUBLIC_KEY, targets)) {
      return true;
    }
    const request = context.switchToHttp().getRequest<AppRequest>();
    request.user = await this.liveSessionService.checkLive(
      await this.verify(request.headers.authorization),
    );
    // The dealership comes only from the verified token, never from the URL or body
    this.tenantContext.setUser(request.user);
    return true;
  }

  private async verify(header = ''): Promise<RequestUser> {
    const [type, token] = header.split(' ');
    if (type !== BEARER || !token) {
      throw new AppException(ERROR_CODE.AUTH_INVALID);
    }
    try {
      const payload = await this.jwtService.verifyAsync<RequestUser>(token);
      const { userId, sessionId, roleId, dealerId, platformRoleId, viewSessionId } = payload;
      return {
        userId,
        sessionId,
        type: payload.type,
        roleId,
        dealerId,
        platformRoleId,
        viewSessionId,
        originUserId: payload.originUserId ?? null,
      };
    } catch (error) {
      const isExpired = error instanceof TokenExpiredError;
      throw new AppException(isExpired ? ERROR_CODE.TOKEN_EXPIRED : ERROR_CODE.AUTH_INVALID);
    }
  }
}
