import { Injectable } from '@nestjs/common';
import { LocationStatus } from '@prisma/client';
import { PrismaService } from '@database/prisma.service';
import {
  ACCOUNT_SELECT,
  LINK_SELECT,
  type AccountRow,
  type LinkRow,
  type NewLink,
  type WorkspaceLocation,
} from './workspace.types';

/** Reads across the dealerships of linked logins, so this does not use BaseRepository. */
@Injectable()
export class WorkspaceRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** Active locations: all of them, or only those given to the membership. */
  listLocations(dealerId: string, onlyOf?: string): Promise<WorkspaceLocation[]> {
    const assigned = onlyOf
      ? { memberships: { some: { membership: { userId: onlyOf, dealerId } } } }
      : {};
    return this.prisma.location.findMany({
      where: { dealerId, status: LocationStatus.ACTIVE, ...assigned },
      select: { id: true, name: true },
      orderBy: { name: 'asc' },
    });
  }

  async hasAllLocations(userId: string, dealerId: string): Promise<boolean> {
    const membership = await this.prisma.membership.findUnique({
      where: { userId_dealerId: { userId, dealerId } },
      select: { allLocations: true },
    });
    return membership?.allLocations ?? false;
  }

  findAccount(userId: string): Promise<AccountRow | null> {
    return this.prisma.user.findUnique({ where: { id: userId }, select: ACCOUNT_SELECT });
  }

  /** Oldest first, so the list keeps its order. */
  listLinks(ownerUserId: string): Promise<LinkRow[]> {
    return this.prisma.linkedAccount.findMany({
      where: { ownerUserId },
      select: LINK_SELECT,
      orderBy: { createdAt: 'asc' },
    });
  }

  /** Adds the link or updates it after a new sign-in. True when it already existed. */
  async saveLink({ ownerUserId, linkedUserId, ...data }: NewLink): Promise<boolean> {
    const where = { ownerUserId_linkedUserId: { ownerUserId, linkedUserId } };
    const saved = await this.prisma.linkedAccount.findUnique({ where, select: { id: true } });
    await this.prisma.linkedAccount.upsert({
      where,
      create: { ownerUserId, linkedUserId, ...data },
      update: data,
    });
    return saved !== null;
  }
}
