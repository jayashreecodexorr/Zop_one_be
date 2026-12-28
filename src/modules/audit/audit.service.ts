import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '@database/prisma.service';
import { TenantContext } from '@middleware/tenant-context';
import type { AuditEntry } from './audit.types';

/** Writes who changed what. The user and IP address come from the request. */
@Injectable()
export class AuditService {
  private readonly logger = new Logger(AuditService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly context: TenantContext,
  ) {}

  private originOrUser(): string | undefined {
    const user = this.context.optionalUser;
    return user?.originUserId ?? user?.userId;
  }

  /** Never fails the request: the change is already saved. */
  async record({ actorId, ...entry }: AuditEntry): Promise<void> {
    try {
      await this.prisma.auditLog.create({
        data: {
          ...entry,
          // In a linked account the person is the login that signed in
          actorId: actorId ?? this.originOrUser(),
          ip: this.context.ip,
        },
      });
    } catch (error) {
      this.logger.error(error instanceof Error ? error.message : error);
    }
  }
}
