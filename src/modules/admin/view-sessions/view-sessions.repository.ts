import { Injectable } from '@nestjs/common';
import { LIMITS } from '@common/constants';
import { expiresIn } from '@common/utils/token.util';
import { PrismaService } from '@database/prisma.service';
import type { ActiveView } from '@modules/auth/auth.types';

const VIEW_SELECT = { id: true, dealerId: true } as const;

@Injectable()
export class ViewSessionsRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findDealerId(id: string): Promise<string | null> {
    const tenant = await this.prisma.tenant.findFirst({
      where: { id, deletedAt: null },
      select: { id: true },
    });
    return tenant?.id ?? null;
  }

  findActive(userId: string, dealerId: string): Promise<ActiveView | null> {
    return this.prisma.viewSession.findFirst({
      where: { userId, dealerId, endedAt: null, expiresAt: { gt: new Date() } },
      select: VIEW_SELECT,
    });
  }

  create(userId: string, dealerId: string): Promise<ActiveView> {
    return this.prisma.viewSession.create({
      data: { userId, dealerId, expiresAt: expiresIn(LIMITS.VIEW_SESSION_SECONDS) },
      select: VIEW_SELECT,
    });
  }

  async end(id: string, userId: string): Promise<void> {
    await this.prisma.viewSession.updateMany({
      where: { id, userId, endedAt: null },
      data: { endedAt: new Date() },
    });
  }
}
