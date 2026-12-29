import { Injectable } from '@nestjs/common';
import { MembershipStatus, TenantStatus } from '@prisma/client';
import { ERROR_CODE } from '@common/constants';
import { AppException } from '@common/utils/app.exception';
import { PrismaService } from '@database/prisma.service';
import { OPEN_INVITE_SELECT, type InviteMembership, type OpenInvite } from './invitations.types';

/** Invites are read before login, so this does not use BaseRepository. */
@Injectable()
export class InvitationsRepository {
  constructor(private readonly prisma: PrismaService) {}

  findOpen(tokenHash: string): Promise<OpenInvite | null> {
    return this.prisma.invitation.findFirst({
      where: {
        tokenHash,
        acceptedAt: null,
        expiresAt: { gt: new Date() },
        membership: { status: MembershipStatus.INVITED },
      },
      select: OPEN_INVITE_SELECT,
    });
  }

  async isUsed(tokenHash: string): Promise<boolean> {
    const count = await this.prisma.invitation.count({
      where: { tokenHash, acceptedAt: { not: null } },
    });
    return count > 0;
  }

  /** Activates the membership, the first password and the dealership. Fails if used meanwhile. */
  accept(
    tokenHash: string,
    { id, userId, dealerId }: InviteMembership,
    passwordHash: string | null,
  ): Promise<void> {
    return this.prisma.$transaction(async (tx) => {
      const now = new Date();
      const { count } = await tx.invitation.updateMany({
        where: { tokenHash, acceptedAt: null, expiresAt: { gt: now } },
        data: { acceptedAt: now },
      });
      const membership = await tx.membership.updateMany({
        where: { id, status: MembershipStatus.INVITED },
        data: { status: MembershipStatus.ACTIVE },
      });
      if (count === 0 || membership.count === 0) {
        throw new AppException(ERROR_CODE.LINK_EXPIRED);
      }
      if (passwordHash) {
        await tx.user.updateMany({
          where: { id: userId, passwordHash: null },
          data: { passwordHash },
        });
      }
      if (dealerId) {
        await tx.tenant.updateMany({
          where: { id: dealerId, status: TenantStatus.INVITED },
          data: { status: TenantStatus.ACTIVE },
        });
      }
      await tx.invitation.deleteMany({ where: { membershipId: id, acceptedAt: null } });
    });
  }
}
