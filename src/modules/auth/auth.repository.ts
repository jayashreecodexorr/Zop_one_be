import { Injectable } from '@nestjs/common';
import { MembershipStatus } from '@prisma/client';
import { PrismaService } from '@database/prisma.service';
import type { CreatedSuperAdmin, CurrentUserProfile, LoginUser, NewSuperAdmin } from './auth.types';

/** Login happens before the dealership is known, so this does not use BaseRepository. */
@Injectable()
export class AuthRepository {
  constructor(private readonly prisma: PrismaService) {}

  findLoginUser(email: string): Promise<LoginUser | null> {
    return this.prisma.user.findUnique({
      where: { email },
      select: { id: true, passwordHash: true },
    });
  }

  async findProfile(
    userId: string,
    roleId: string,
    dealerId: string | null,
  ): Promise<Omit<CurrentUserProfile, 'isReadOnly'> | null> {
    const [user, role, tenant] = await Promise.all([
      this.prisma.user.findUnique({
        where: { id: userId },
        select: { id: true, email: true, name: true },
      }),
      this.prisma.role.findUnique({
        where: { id: roleId },
        select: { key: true, name: true, permissions: true },
      }),
      dealerId
        ? this.prisma.tenant.findUnique({
            where: { id: dealerId },
            select: { id: true, name: true, status: true },
          })
        : null,
    ]);
    if (!user || !role) {
      return null;
    }
    const { key: roleKey, name: roleName, permissions } = role;
    return { ...user, roleKey, roleName, permissions, tenant };
  }

  /**
   * Null when a super admin already exists. The role row is locked, so two first signups at once
   * cannot both succeed.
   */
  createFirstSuperAdmin(user: NewSuperAdmin, roleId: string): Promise<CreatedSuperAdmin | null> {
    return this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM roles WHERE id = ${roleId}::uuid FOR UPDATE`;
      if ((await tx.membership.count({ where: { dealerId: null } })) > 0) {
        return null;
      }
      return tx.user.create({
        data: { ...user, memberships: { create: { roleId, status: MembershipStatus.ACTIVE } } },
        select: { id: true, name: true, email: true, createdAt: true },
      });
    });
  }
}
