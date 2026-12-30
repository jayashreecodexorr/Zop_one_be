import { Injectable } from '@nestjs/common';
import { Prisma, TenantStatus } from '@prisma/client';
import { PrismaService } from '@database/prisma.service';
import { ERASE_TRANSACTION } from './tenants.constants';
import type { ErasedFiles } from './tenants.types';

/** Removes a dealership with every row that belongs to it. */
@Injectable()
export class TenantEraserRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** All or nothing. Null when the dealership is already gone. */
  erase(dealerId: string): Promise<ErasedFiles | null> {
    return this.prisma.$transaction(async (tx) => {
      // Locks the row: an invite accepted at the same moment waits, and then finds nothing
      const { count } = await tx.tenant.updateMany({
        where: { id: dealerId, deletedAt: null },
        data: { status: TenantStatus.SUSPENDED },
      });
      if (!count) {
        return null;
      }
      const files = await this.findFiles(tx, dealerId);
      const members = await tx.membership.findMany({
        where: { dealerId },
        select: { userId: true },
      });
      await this.deleteRecords(tx, dealerId);
      await this.deleteAccess(tx, dealerId);
      await this.deleteLogins(
        tx,
        members.map(({ userId }) => userId),
      );
      await tx.tenant.delete({ where: { id: dealerId } });
      return files;
    }, ERASE_TRANSACTION);
  }

  private async findFiles(tx: Prisma.TransactionClient, dealerId: string): Promise<ErasedFiles> {
    const attachments = await tx.attachment.findMany({
      where: { dealerId },
      select: { storageKey: true },
    });
    const { logoUrl } = await tx.tenant.findUniqueOrThrow({
      where: { id: dealerId },
      select: { logoUrl: true },
    });
    const isShared =
      logoUrl !== null &&
      (await tx.tenant.count({ where: { logoUrl, id: { not: dealerId } } })) > 0;
    return {
      storageKeys: attachments.map(({ storageKey }) => storageKey),
      logoUrl: isShared ? null : logoUrl,
    };
  }

  /** A lead takes its notes, tasks, appointments, credit applications, quotes and so on with it. */
  private async deleteRecords(tx: Prisma.TransactionClient, dealerId: string): Promise<void> {
    const where = { dealerId };
    // The records of a source go with it
    await tx.inventorySource.deleteMany({ where });
    await tx.lead.deleteMany({ where });
    await tx.customer.deleteMany({ where });
    await tx.vehicle.deleteMany({ where });
    await tx.lender.deleteMany({ where });
    await tx.taxProfile.deleteMany({ where });
    await tx.dealerCounter.deleteMany({ where });
    // The journey steps go with the dealership row: the built-in ones cannot be deleted by themselves
    await tx.leadOption.deleteMany({ where });
  }

  /** The order follows the foreign keys: memberships use roles and locations. */
  private async deleteAccess(tx: Prisma.TransactionClient, dealerId: string): Promise<void> {
    const where = { dealerId };
    await tx.apiKey.deleteMany({ where });
    await tx.team.deleteMany({ where });
    await tx.viewSession.deleteMany({ where });
    await tx.linkedAccount.deleteMany({ where: { linkedDealerId: dealerId } });
    await tx.membership.deleteMany({ where });
    await tx.role.deleteMany({ where });
    await tx.location.deleteMany({ where });
    // Devices of people who stay go back to their own home on the next refresh
    await tx.refreshSession.updateMany({
      where,
      data: { dealerId: null, viewSessionId: null, actingUserId: null },
    });
    // The history stays; entity_id still names the dealership
    await tx.auditLog.updateMany({ where, data: { dealerId: null } });
  }

  /** Only people without any other dealership lose their login, so their email can be used again. */
  private async deleteLogins(tx: Prisma.TransactionClient, memberIds: string[]): Promise<void> {
    const none = { none: {} };
    const users = await tx.user.findMany({
      where: {
        id: { in: memberIds },
        memberships: none,
        // Nothing of another dealership may still point to the person
        ownedLeads: none,
        createdLeads: none,
        leadNotes: none,
        leadLogs: none,
        apiKeys: none,
        ledTeams: none,
      },
      select: { id: true },
    });
    const ids = { in: users.map(({ id }) => id) };
    await tx.passwordToken.deleteMany({ where: { userId: ids } });
    await tx.refreshSession.deleteMany({ where: { userId: ids } });
    await tx.viewSession.deleteMany({ where: { userId: ids } });
    await tx.linkedAccount.deleteMany({
      where: { OR: [{ ownerUserId: ids }, { linkedUserId: ids }] },
    });
    await tx.auditLog.updateMany({ where: { actorId: ids }, data: { actorId: null } });
    await tx.user.deleteMany({ where: { id: ids } });
  }
}
