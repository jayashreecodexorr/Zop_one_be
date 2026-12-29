import { Injectable, Logger, type OnApplicationBootstrap } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { LIMITS } from '@common/constants';
import { cleanPayload, splitRepeats, toSyncRow } from './inventory-record.util';
import { InventorySyncRepository } from './inventory-sync.repository';
import type {
  PendingSource,
  SyncItem,
  SyncOutcome,
  SyncRow,
  SyncSource,
} from './inventory-sync.types';
import type { PartnerKey, SourceMapping } from './partner.types';
import { planRows } from './inventory-plan.util';

/**
 * Turns what a source sends into inventory: the complete JSON is kept in inventory_records, and the
 * columns the CRM uses are read from it with the mapping of the source.
 */
@Injectable()
export class InventorySyncService implements OnApplicationBootstrap {
  private readonly logger = new Logger(InventorySyncService.name);

  constructor(private readonly syncRepository: InventorySyncRepository) {}

  /** Goes on with what a restart stopped. The start of the API does not wait for it. */
  onApplicationBootstrap(): void {
    void this.syncRepository
      .pendingSources()
      .then(async (sources) => {
        for (const source of sources) {
          await this.readAgain(source);
        }
      })
      .catch((error: unknown) => this.logger.error(error));
  }

  /** Saves in groups; one that fails stops the call, and sending it all again is safe. */
  async receive(key: PartnerKey, list: unknown[]): Promise<SyncOutcome[]> {
    const id = await this.syncRepository.sourceIdOf(key);
    const receivedAt = new Date();
    const items = list.map((payload, index) => ({ index, payload: cleanPayload(payload) }));
    const outcomes: SyncOutcome[] = [];
    for (let start = 0; start < items.length; start += LIMITS.PARTNER_VEHICLES_CHUNK) {
      const chunk = items.slice(start, start + LIMITS.PARTNER_VEHICLES_CHUNK);
      const save = () => this.saveChunk({ id, dealerId: key.dealerId }, chunk, receivedAt);
      // A CSV import can add the same stock number at this moment; the second try finds it
      outcomes.push(...(await save().catch((error: unknown) => this.retry(error, save))));
    }
    await this.syncRepository.removeOldUnknown(id);
    return outcomes;
  }

  /** Saves the mapping, then reads every kept JSON again in the background. */
  async applyMapping(source: PendingSource, mapping: SourceMapping): Promise<boolean> {
    const isSaved = await this.syncRepository.saveMapping(source.dealerId, source.id, mapping);
    if (isSaved) {
      void this.readAgain(source);
    }
    return isSaved;
  }

  private retry(error: unknown, save: () => Promise<SyncOutcome[]>): Promise<SyncOutcome[]> {
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      return save();
    }
    throw error;
  }

  private saveChunk(
    { id, dealerId }: PendingSource,
    items: SyncItem[],
    receivedAt: Date,
  ): Promise<SyncOutcome[]> {
    return this.syncRepository.locked(dealerId, async (tx) => {
      const source = await this.syncRepository.findSource(tx, id);
      const rows = items.map((item) => toSyncRow(item, source.mapping, receivedAt));
      return this.saveRows(tx, source, rows, false);
    });
  }

  /** Until nothing waits. An error leaves the rest waiting for the next start or mapping change. */
  private async readAgain({ id, dealerId }: PendingSource): Promise<void> {
    try {
      let count: number;
      do {
        count = await this.syncRepository.locked(dealerId, async (tx) => {
          const source = await this.syncRepository.findSource(tx, id);
          const pending = await this.syncRepository.findPending(tx, id);
          const rows = pending.map(({ externalKey, payload, receivedAt }, index) => ({
            ...toSyncRow({ index, payload }, source.mapping, receivedAt),
            externalKey,
          }));
          await this.saveRows(tx, source, rows, true);
          return rows.length;
        });
      } while (count > 0);
    } catch (error) {
      this.logger.error(`Inventory source ${id} was not read again: ${String(error)}`);
    }
  }

  private async saveRows(
    tx: Prisma.TransactionClient,
    source: SyncSource,
    rows: SyncRow[],
    isForced: boolean,
  ): Promise<SyncOutcome[]> {
    const split = splitRepeats(rows);
    const state = await this.syncRepository.findState(tx, source, split.rows);
    const plan = planRows(split, state, isForced);
    await this.syncRepository.save(tx, source, plan);
    return plan.outcomes;
  }
}
