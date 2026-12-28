import { Injectable } from '@nestjs/common';
import type { RoleLevel } from '@prisma/client';
import { PrismaService } from '@database/prisma.service';
import { ROLE_SELECT, type RoleItem } from './roles.types';

/** System roles are shared by all dealerships, so this does not use BaseRepository. */
@Injectable()
export class RolesRepository {
  constructor(private readonly prisma: PrismaService) {}

  listSystemRoles(): Promise<RoleItem[]> {
    return this.prisma.role.findMany({
      where: { dealerId: null },
      select: ROLE_SELECT,
      orderBy: { name: 'asc' },
    });
  }

  findLockedRole(level: RoleLevel): Promise<RoleItem | null> {
    return this.prisma.role.findFirst({
      where: { level, isLocked: true, dealerId: null },
      select: ROLE_SELECT,
    });
  }

  async findPermissions(id: string): Promise<string[]> {
    const role = await this.prisma.role.findUnique({
      where: { id },
      select: { permissions: true },
    });
    return role?.permissions ?? [];
  }
}
