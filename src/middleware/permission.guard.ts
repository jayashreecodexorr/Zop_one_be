import { Injectable, type CanActivate, type ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ERROR_CODE } from '@common/constants';
import type { Permission, AppRequest } from '@common/types/request-user.types';
import { AppException } from '@common/utils/app.exception';
import { REQUIRED_PERMISSION_KEY } from '@middleware/auth.decorators';
import { RolesService } from '@modules/roles/roles.service';

@Injectable()
export class PermissionGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly rolesService: RolesService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const permissions = this.reflector.getAllAndOverride<Permission[] | undefined>(
      REQUIRED_PERMISSION_KEY,
      [context.getHandler(), context.getClass()],
    );
    const { user } = context.switchToHttp().getRequest<AppRequest>();
    if (!permissions?.length || !user) {
      return true;
    }
    // In a view the super admin reads like the Owner and keeps the Master Panel permissions
    const roleIds = [user.roleId, user.platformRoleId].filter((id) => id !== null);
    for (const roleId of roleIds) {
      for (const permission of permissions) {
        if (await this.rolesService.hasPermission(roleId, permission)) {
          return true;
        }
      }
    }
    throw new AppException(ERROR_CODE.FORBIDDEN);
  }
}
