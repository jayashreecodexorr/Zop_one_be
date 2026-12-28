import { Injectable } from '@nestjs/common';
import { MembershipStatus, type SessionEndReason } from '@prisma/client';
import { PrismaService } from '@database/prisma.service';
import {
  ACCESS_SELECT,
  LINK_ACCESS_SELECT,
  type LinkAccess,
  type LiveState,
  type ActiveSession,
  type ActiveView,
  type NewSession,
  type RotatedSession,
  type SessionPointer,
  type UserAccess,
} from './auth.types';

/** Sessions belong to a user, not to one dealership, so this does not use BaseRepository. */
@Injectable()
export class SessionRepository {
  constructor(private readonly prisma: PrismaService) {}

  async create(session: NewSession): Promise<string> {
    const { id } = await this.prisma.refreshSession.create({ data: session, select: { id: true } });
    return id;
  }

  findActive(tokenHash: string): Promise<ActiveSession | null> {
    return this.prisma.refreshSession.findFirst({
      where: { tokenHash, revokedAt: null, expiresAt: { gt: new Date() } },
      select: { id: true, userId: true, dealerId: true, viewSessionId: true, actingUserId: true },
    });
  }

  /** Gives the device a new token. False when the old one was used meanwhile. */
  async rotate(oldTokenHash: string, session: RotatedSession): Promise<boolean> {
    const { count } = await this.prisma.refreshSession.updateMany({
      where: { tokenHash: oldTokenHash, revokedAt: null, expiresAt: { gt: new Date() } },
      data: session,
    });
    return count > 0;
  }

  /** False when the device has logged out or expired. */
  async setPointer(id: string, pointer: SessionPointer): Promise<boolean> {
    const { count } = await this.prisma.refreshSession.updateMany({
      where: { id, revokedAt: null, expiresAt: { gt: new Date() } },
      data: pointer,
    });
    return count > 0;
  }

  async revoke(tokenHash: string): Promise<void> {
    await this.prisma.refreshSession.updateMany({
      where: { tokenHash, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  /** The device's session, and for a dealership token the member's role and status now. */
  async findLive(sessionId: string, userId: string, dealerId: string | null): Promise<LiveState> {
    const [session, membership] = await Promise.all([
      this.prisma.refreshSession.findUnique({
        where: { id: sessionId },
        select: { revokedAt: true, endReason: true },
      }),
      dealerId
        ? this.prisma.membership.findUnique({
            where: { userId_dealerId: { userId, dealerId } },
            select: { roleId: true, status: true },
          })
        : null,
    ]);
    return { session, membership };
  }

  /** Signs a member out of one dealership on every device, own or linked, with the reason. */
  async endFor(dealerId: string, userId: string, endReason: SessionEndReason): Promise<void> {
    await this.prisma.refreshSession.updateMany({
      where: { dealerId, revokedAt: null, OR: [{ userId }, { actingUserId: userId }] },
      data: { revokedAt: new Date(), endReason },
    });
  }

  /** Why a refresh token stopped working, when someone else ended it. */
  async findEndReason(tokenHash: string): Promise<SessionEndReason | null> {
    const session = await this.prisma.refreshSession.findUnique({
      where: { tokenHash },
      select: { endReason: true },
    });
    return session?.endReason ?? null;
  }

  /** Active memberships of the user, last used first. Deleted dealerships are left out. */
  findAccess(userId: string): Promise<UserAccess | null> {
    return this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        ...ACCESS_SELECT,
        memberships: {
          ...ACCESS_SELECT.memberships,
          where: {
            status: MembershipStatus.ACTIVE,
            OR: [{ dealerId: null }, { tenant: { deletedAt: null } }],
          },
          orderBy: { lastUsedAt: { sort: 'desc', nulls: 'last' } },
        },
      },
    });
  }

  findLink(ownerUserId: string, linkedUserId: string): Promise<LinkAccess | null> {
    return this.prisma.linkedAccount.findUnique({
      where: { ownerUserId_linkedUserId: { ownerUserId, linkedUserId } },
      select: LINK_ACCESS_SELECT,
    });
  }

  findActiveView(id: string, userId: string): Promise<ActiveView | null> {
    return this.prisma.viewSession.findFirst({
      where: {
        id,
        userId,
        endedAt: null,
        expiresAt: { gt: new Date() },
        tenant: { deletedAt: null },
      },
      select: { id: true, dealerId: true },
    });
  }

  async markUsed(userId: string, dealerId: string | null, isLogin: boolean): Promise<void> {
    const now = new Date();
    if (isLogin) {
      await this.prisma.user.update({ where: { id: userId }, data: { lastLoginAt: now } });
    }
    if (dealerId) {
      await this.prisma.membership.updateMany({
        where: { userId, dealerId },
        data: { lastUsedAt: now },
      });
    }
  }
}
