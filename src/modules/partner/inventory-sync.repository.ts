import { Injectable } from '@nestjs/common';
import { InventoryRecordStatus, Prisma } from '@prisma/client';
import { LIMITS } from '@common/constants';
import { PrismaService } from '@database/prisma.service';
import { NO_ID, OWN_ID } from './inventory-record.util';
import {
  EXISTING_VEHICLE_SELECT,
  RECORD_SELECT,
  SYNC_SOURCE_SELECT,
  type PendingSource,
  type SyncPlan,
  type SyncRow,
  type SyncSource,
  type SyncState,
} from './inventory-sync.types';
import { SYNC_MESSAGE, SYNC_TRANSACTION } from './partner.constants';
import type { PartnerKey, SourceMapping } from './partner.types';
import { newVehicleData, vehicleChanges } from './vehicle-columns.util';

/**
 * Like PartnerRepository this has no logged-in user: the dealership comes from the source, and every
 * query names it.
 */
@Injectable()
export class InventorySyncRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** One sync of a dealership at a time, so two calls never plan with the same old data. */
  locked<T>(dealerId: string, work: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> {
    return this.prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${dealerId}, 0))`;
      return work(tx);
    }, SYNC_TRANSACTION);
  }

  /** The source of an API key; its first inventory call makes one with the name of the key. */
  sourceIdOf({ id, dealerId }: PartnerKey): Promise<string> {
    return this.locked(dealerId, async (tx) => {
      const { sourceId, name } = await tx.apiKey.findUniqueOrThrow({
        where: { id },
        select: { sourceId: true, name: true },
      });
      const lastReceivedAt = new Date();
      if (sourceId) {
        await tx.inventorySource.update({ where: { id: sourceId }, data: { lastReceivedAt } });
        return sourceId;
      }
      const source = await tx.inventorySource.create({
        data: { dealerId, name, lastReceivedAt, apiKeys: { connect: { id } } },
        select: { id: true },
      });
      return source.id;
    });
  }

  /** Read inside the lock, so a mapping saved meanwhile is used. */
  async findSource(tx: Prisma.TransactionClient, id: string): Promise<SyncSource> {
    const { tenant, mapping, dealerId } = await tx.inventorySource.findUniqueOrThrow({
      where: { id },
      select: SYNC_SOURCE_SELECT,
    });
    return {
      id,
      dealerId,
      locationId: tenant.locations[0]?.id ?? null,
      mapping: mapping as SourceMapping,
    };
  }

  async findState(
    tx: Prisma.TransactionClient,
    { id: sourceId, dealerId }: SyncSource,
    rows: SyncRow[],
  ): Promise<SyncState> {
    const records = await tx.inventoryRecord.findMany({
      where: { sourceId, externalKey: { in: rows.map(({ externalKey }) => externalKey) } },
      select: RECORD_SELECT,
    });
    const inputs = rows.flatMap(({ input }) => input ?? []);
    const vehicles = await tx.vehicle.findMany({
      where: {
        dealerId,
        OR: [
          { id: { in: records.flatMap(({ vehicleId }) => vehicleId ?? []) } },
          { stockNumber: { in: inputs.map(({ stockNumber }) => stockNumber) } },
          { vin: { in: inputs.flatMap(({ vin }) => vin || []) } },
        ],
      },
      select: EXISTING_VEHICLE_SELECT,
      orderBy: { createdAt: 'asc' },
    });
    return { records, vehicles };
  }

  async save(tx: Prisma.TransactionClient, source: SyncSource, plan: SyncPlan): Promise<void> {
    const { id: sourceId, dealerId, locationId } = source;
    await tx.vehicle.createMany({
      data: plan.creates.map(({ id, input }) => ({
        ...newVehicleData(input, dealerId, locationId),
        id,
      })),
    });
    for (const { id, input, stockNumber } of plan.updates) {
      await tx.vehicle.update({
        where: { id, dealerId },
        data: vehicleChanges(input, stockNumber),
        select: { id: true },
      });
    }
    await this.clearRecords(tx, sourceId, plan);
    const processedAt = new Date();
    await tx.inventoryRecord.createMany({
      data: plan.records.map(({ row, vehicleId, status, message }) => ({
        dealerId,
        sourceId,
        externalKey: row.externalKey,
        vehicleId,
        payload: row.payload ?? Prisma.JsonNull,
        payloadHash: row.payloadHash,
        status,
        message,
        sourceUpdatedAt: row.sourceUpdatedAt,
        receivedAt: row.receivedAt,
        processedAt,
      })),
    });
  }

  /** Makes room for the new records: one per key, and one saved record per vehicle. */
  private async clearRecords(tx: Prisma.TransactionClient, sourceId: string, plan: SyncPlan) {
    const keys = [...plan.records.map(({ row }) => row.externalKey), ...plan.staleKeys];
    await tx.inventoryRecord.deleteMany({ where: { sourceId, externalKey: { in: keys } } });
    const vehicleId = { in: plan.records.flatMap((record) => record.vehicleId ?? []) };
    await tx.inventoryRecord.deleteMany({
      where: { sourceId, vehicleId, NOT: { externalKey: { startsWith: OWN_ID } } },
    });
    await tx.inventoryRecord.updateMany({
      where: { sourceId, vehicleId },
      data: { vehicleId: null, status: 'failed', message: SYNC_MESSAGE.SAME_VEHICLE },
    });
  }

  /** Saves the mapping and marks every record to be read again with it. False: no such source. */
  saveMapping(dealerId: string, id: string, mapping: SourceMapping): Promise<boolean> {
    return this.locked(dealerId, async (tx) => {
      const { count } = await tx.inventorySource.updateMany({
        where: { id, dealerId },
        data: { mapping },
      });
      await tx.inventoryRecord.updateMany({
        where: { sourceId: id, dealerId },
        data: { status: InventoryRecordStatus.pending },
      });
      return count > 0;
    });
  }

  /** Payloads without any id, stock number or VIN pile up with every change, so old ones go. */
  async removeOldUnknown(sourceId: string): Promise<void> {
    const receivedAt = { lt: new Date(Date.now() - LIMITS.PARTNER_LOG_DAYS * LIMITS.DAY_MS) };
    await this.prisma.inventoryRecord.deleteMany({
      where: { sourceId, vehicleId: null, externalKey: { startsWith: NO_ID }, receivedAt },
    });
  }

  /** The next records waiting to be read again, oldest first, so the newest data wins. */
  findPending(tx: Prisma.TransactionClient, sourceId: string) {
    return tx.inventoryRecord.findMany({
      where: { sourceId, status: InventoryRecordStatus.pending },
      select: { externalKey: true, payload: true, receivedAt: true },
      orderBy: [{ receivedAt: 'asc' }, { id: 'asc' }],
      take: LIMITS.PARTNER_VEHICLES_CHUNK,
    });
  }

  async pendingSources(): Promise<PendingSource[]> {
    const rows = await this.prisma.inventoryRecord.findMany({
      where: { status: InventoryRecordStatus.pending },
      distinct: ['sourceId'],
      select: { sourceId: true, dealerId: true },
    });
    return rows.map(({ sourceId, dealerId }) => ({ id: sourceId, dealerId }));
  }
}
