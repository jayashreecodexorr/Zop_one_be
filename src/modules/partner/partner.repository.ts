import { Injectable } from '@nestjs/common';
import { PrismaService } from '@database/prisma.service';
import { PARTNER_KEY_SELECT, type PartnerKeyRow } from './partner.types';

/**
 * A partner call has no logged-in user, so this does not use BaseRepository: the dealership comes
 * from the checked API key and every query names it.
 */
@Injectable()
export class PartnerRepository {
  constructor(private readonly prisma: PrismaService) {}

  findKey(keyHash: string): Promise<PartnerKeyRow | null> {
    return this.prisma.apiKey.findUnique({ where: { keyHash }, select: PARTNER_KEY_SELECT });
  }

  async markUsed(id: string): Promise<void> {
    await this.prisma.apiKey.update({ where: { id }, data: { lastUsedAt: new Date() } });
  }
}
