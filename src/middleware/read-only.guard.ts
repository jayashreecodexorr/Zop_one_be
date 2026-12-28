import { Injectable, type CanActivate, type ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ERROR_CODE, MESSAGES } from '@common/constants';
import type { AppRequest } from '@common/types/request-user.types';
import { AppException } from '@common/utils/app.exception';
import { ALLOW_IN_VIEW_KEY } from '@middleware/auth.decorators';

const READ_METHOD = 'GET';

/** A super admin's view of a dealership may read everything and change nothing. */
@Injectable()
export class ReadOnlyGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<AppRequest>();
    const isAllowed = this.reflector.getAllAndOverride<boolean | undefined>(ALLOW_IN_VIEW_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (request.user?.type === 'view' && request.method !== READ_METHOD && !isAllowed) {
      throw new AppException(ERROR_CODE.FORBIDDEN, MESSAGES.DETAIL.READ_ONLY);
    }
    return true;
  }
}
