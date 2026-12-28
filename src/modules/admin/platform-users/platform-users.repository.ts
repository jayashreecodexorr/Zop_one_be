import { Injectable } from '@nestjs/common';
import { MembershipStatus, UserStatus, type Prisma } from '@prisma/client';
import type { PageArgs } from '@common/types/pagination.types';
import { toPageQuery } from '@common/utils/pagination.util';
import { PrismaService } from '@database/prisma.service';
import type { NewInvite } from '@modules/invitations/invitations.types';
import { replaceInvites } from '@modules/invitations/invitations.util';
import {
  PLATFORM_MEMBER_SELECT,
  type CreatePlatformUserDto,
  type PlatformMember,
} from './platform-users.types';

const PLATFORM = { dealerId: null };

/** Super admins belong to no dealership, so this does not use BaseRepository. */
@Injectable()
export class PlatformUsersRepository {
  constructor(private readonly prisma: PrismaService) {}

  list(search: string | undefined, page: PageArgs): Promise<[PlatformMember[], number]> {
    const contains = { contains: search, mode: 'insensitive' } as const;
    const where: Prisma.MembershipWhereInput = {
      ...PLATFORM,
      ...(search && { user: { OR: [{ name: contains }, { email: contains }] } }),
    };
    return Promise.all([
      this.prisma.membership.findMany({
        where,
        select: PLATFORM_MEMBER_SELECT,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        ...toPageQuery(page),
      }),
      this.prisma.membership.count({ where }),
    ]);
  }

  findByUser(userId: string): Promise<PlatformMember | null> {
    return this.prisma.membership.findFirst({
      where: { ...PLATFORM, userId },
      select: PLATFORM_MEMBER_SELECT,
    });
  }

  countActive(): Promise<number> {
    return this.prisma.membership.count({
      where: { ...PLATFORM, status: MembershipStatus.ACTIVE, user: { status: UserStatus.ACTIVE } },
    });
  }

  /** Null when this email is already a super admin. A known email keeps its login and password. */
  create(
    { name, email }: CreatePlatformUserDto,
    roleId: string,
    invite: NewInvite,
  ): Promise<PlatformMember | null> {
    return this.prisma.$transaction(async (tx) => {
      if (
        await tx.membership.findFirst({
          where: { ...PLATFORM, user: { email } },
          select: { id: true },
        })
      ) {
        return null;
      }
      return tx.membership.create({
        data: {
          status: MembershipStatus.INVITED,
          role: { connect: { id: roleId } },
          user: { connectOrCreate: { where: { email }, create: { email, name } } },
          invitations: { create: invite.data },
        },
        select: PLATFORM_MEMBER_SELECT,
      });
    });
  }

  /** With closeInvites the open invite links stop working. */
  setStatus(id: string, status: MembershipStatus, closeInvites: boolean): Promise<PlatformMember> {
    return this.prisma.membership.update({
      where: { id },
      data: { status, ...(closeInvites && { invitations: { deleteMany: { acceptedAt: null } } }) },
      select: PLATFORM_MEMBER_SELECT,
    });
  }

  async replaceInvite(id: string, invite: NewInvite): Promise<void> {
    await this.prisma.membership.update({
      where: { id },
      data: { invitations: replaceInvites(invite) },
    });
  }
}
