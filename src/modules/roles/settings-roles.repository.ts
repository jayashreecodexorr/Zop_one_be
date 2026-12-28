import { Injectable } from '@nestjs/common';
import { RoleLevel, type Prisma } from '@prisma/client';
import { PrismaService } from '@database/prisma.service';
import { CUSTOM_ROLE_KEY } from './roles.constants';
import { TENANT_ROLE_SELECT, type SettingsRoleDto, type TenantRoleRow } from './roles.types';

/** Shared defaults and the dealership's own roles together; dealer_id is always given here. */
const ofTenant = (dealerId: string): Prisma.RoleWhereInput => ({
  level: RoleLevel.TENANT,
  OR: [{ dealerId: null }, { dealerId }],
});

/** Roles mix shared and dealership rows, so this does not use BaseRepository. */
@Injectable()
export class SettingsRolesRepository {
  constructor(private readonly prisma: PrismaService) {}

  listFor(dealerId: string): Promise<TenantRoleRow[]> {
    return this.prisma.role.findMany({
      where: ofTenant(dealerId),
      select: TENANT_ROLE_SELECT,
      orderBy: { name: 'asc' },
    });
  }

  create(dealerId: string, { name, permissions }: SettingsRoleDto): Promise<TenantRoleRow> {
    return this.prisma.role.create({
      data: { key: CUSTOM_ROLE_KEY, level: RoleLevel.TENANT, dealerId, name, permissions },
      select: TENANT_ROLE_SELECT,
    });
  }

  update(id: string, { name, permissions }: SettingsRoleDto): Promise<TenantRoleRow> {
    return this.prisma.role.update({
      where: { id },
      data: { name, permissions },
      select: TENANT_ROLE_SELECT,
    });
  }

  /** The first edit of a default role: the dealership gets its own copy and its members move to it. */
  copyFor(dealerId: string, base: TenantRoleRow, dto: SettingsRoleDto): Promise<TenantRoleRow> {
    return this.prisma.$transaction(async (tx) => {
      const copy = await tx.role.create({
        data: {
          key: base.key,
          level: RoleLevel.TENANT,
          dealerId,
          parentId: base.parentId,
          isSystem: true,
          name: dto.name,
          permissions: dto.permissions,
        },
        select: TENANT_ROLE_SELECT,
      });
      await tx.membership.updateMany({
        where: { dealerId, roleId: base.id },
        data: { roleId: copy.id },
      });
      return copy;
    });
  }
}
