import { Injectable } from '@nestjs/common';
import type { InventoryRecordStatus } from '@prisma/client';
import type { PageArgs } from '@common/types/pagination.types';
import { toPageQuery } from '@common/utils/pagination.util';
import { BaseRepository } from '@database/base.repository';
import { SOURCE_LIMITS } from './inventory-sources.constants';
import {
  RECORD_ITEM_SELECT,
  SOURCE_SELECT,
  type RecordItem,
  type SourceRow,
  type StatusCount,
} from './inventory-sources.types';

/** this.db adds dealer_id to every query. */
@Injectable()
export class InventorySourcesRepository extends BaseRepository {
  list(): Promise<SourceRow[]> {
    return this.db.inventorySource.findMany({
      select: SOURCE_SELECT,
      orderBy: { createdAt: 'asc' },
    });
  }

  find(id: string): Promise<SourceRow | null> {
    return this.db.inventorySource.findFirst({ where: { id }, select: SOURCE_SELECT });
  }

  async rename(id: string, name: string): Promise<void> {
    await this.db.inventorySource.updateMany({ where: { id }, data: { name } });
  }

  async counts(): Promise<StatusCount[]> {
    const groups = await this.db.inventoryRecord.groupBy({
      by: ['sourceId', 'status'],
      _count: { _all: true },
    });
    return groups.map(({ sourceId, status, _count }) => ({ sourceId, status, count: _count._all }));
  }

  async newestPayloads(sourceId: string): Promise<unknown[]> {
    const rows = await this.db.inventoryRecord.findMany({
      where: { sourceId },
      select: { payload: true },
      orderBy: [{ receivedAt: 'desc' }, { id: 'asc' }],
      take: SOURCE_LIMITS.FIELD_RECORDS,
    });
    return rows.map(({ payload }) => payload);
  }

  records(
    sourceId: string,
    status: InventoryRecordStatus | undefined,
    page: PageArgs,
  ): Promise<[RecordItem[], number]> {
    const where = { sourceId, status };
    return Promise.all([
      this.db.inventoryRecord.findMany({
        where,
        select: RECORD_ITEM_SELECT,
        orderBy: [{ receivedAt: 'desc' }, { id: 'asc' }],
        ...toPageQuery(page),
      }),
      this.db.inventoryRecord.count({ where }),
    ]);
  }
}
