import { Injectable } from '@nestjs/common';
import type { RoleLevel } from '@prisma/client';
import { ERROR_CODE, LIMITS, MESSAGES } from '@common/constants';
import type { Permission } from '@common/types/request-user.types';
import { AppException } from '@common/utils/app.exception';
import { RolesRepository } from './roles.repository';
import type { CachedRole, RoleItem } from './roles.types';

/** Roles and their permissions always come from the roles table. */
@Injectable()
export class RolesService {
  private readonly cache = new Map<string, CachedRole>();

  constructor(private readonly rolesRepository: RolesRepository) {}

  list(): Promise<RoleItem[]> {
    return this.rolesRepository.listSystemRoles();
  }

  /** Runs on every protected request, so permissions are kept in memory for a short time. */
  async hasPermission(roleId: string, permission: Permission): Promise<boolean> {
    const cached = this.cache.get(roleId);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.permissions.has(permission);
    }
    const permissions = new Set<string>(await this.rolesRepository.findPermissions(roleId));
    const expiresAt = Date.now() + LIMITS.ROLE_CACHE_SECONDS * LIMITS.SECOND_MS;
    this.cache.set(roleId, { permissions, expiresAt });
    return permissions.has(permission);
  }

  /** After a role is edited, its permissions are read again on the next request. */
  forget(roleId: string): void {
    this.cache.delete(roleId);
  }

  /** The top role of a level, which nobody can edit: Super Admin (platform) or Owner (tenant). */
  async getLockedRole(level: RoleLevel): Promise<RoleItem> {
    const role = await this.rolesRepository.findLockedRole(level);
    if (!role) {
      throw new AppException(ERROR_CODE.INTERNAL_ERROR, MESSAGES.DETAIL.ROLE_MISSING);
    }
    return role;
  }
}
