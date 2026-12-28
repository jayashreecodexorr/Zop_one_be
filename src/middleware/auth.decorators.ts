import { SetMetadata, createParamDecorator, type ExecutionContext } from '@nestjs/common';
import type { Permission, AppRequest, RequestUser } from '@common/types/request-user.types';

export const IS_PUBLIC_KEY = 'isPublic';

/** The route works without an access token. */
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);

export const REQUIRED_PERMISSION_KEY = 'requiredPermission';

/** Only users whose role has one of these permissions in the database may call the route. */
export const RequirePermission = (...permissions: Permission[]) =>
  SetMetadata(REQUIRED_PERMISSION_KEY, permissions);

export const ALLOW_IN_VIEW_KEY = 'allowInView';

/** A change that a read-only view may still make, for example ending the view. */
export const AllowInView = () => SetMetadata(ALLOW_IN_VIEW_KEY, true);

export const CurrentUser = createParamDecorator(
  (_data: unknown, context: ExecutionContext): RequestUser | undefined =>
    context.switchToHttp().getRequest<AppRequest>().user,
);
