import { Injectable } from '@nestjs/common';
import { ERROR_CODE } from '@common/constants';
import type { PaginatedList } from '@common/types/pagination.types';
import { AppException } from '@common/utils/app.exception';
import { toPaginatedList } from '@common/utils/pagination.util';
import { TenantContext } from '@middleware/tenant-context';
import { AUDIT_ACTION, AUDIT_ENTITY } from '@modules/audit/audit.constants';
import { AuditService } from '@modules/audit/audit.service';
import { InventorySyncService } from '../inventory-sync.service';
import type { SourceMapping } from '../partner.types';
import { InventorySourcesRepository } from './inventory-sources.repository';
import type {
  InventorySourceItem,
  ListRecordsDto,
  RecordItem,
  SourceField,
  SourceRow,
  UpdateSourceDto,
} from './inventory-sources.types';
import { countsOf, sourceFields } from './inventory-sources.util';

@Injectable()
export class InventorySourcesService {
  constructor(
    private readonly sourcesRepository: InventorySourcesRepository,
    private readonly inventorySyncService: InventorySyncService,
    private readonly auditService: AuditService,
    private readonly context: TenantContext,
  ) {}

  async list(): Promise<InventorySourceItem[]> {
    const [sources, counts] = await Promise.all([
      this.sourcesRepository.list(),
      this.sourcesRepository.counts(),
    ]);
    return sources.map((source) => ({ ...source, counts: countsOf(counts, source.id) }));
  }

  /** A new mapping is used at once for new data; the vehicles already here follow in the background. */
  async update(id: string, { name, mapping }: UpdateSourceDto): Promise<InventorySourceItem> {
    const before = await this.source(id);
    if (name !== undefined) {
      await this.sourcesRepository.rename(id, name);
    }
    if (mapping !== undefined) {
      const { dealerId } = this.context;
      await this.inventorySyncService.applyMapping({ id, dealerId }, mapping);
    }
    await this.auditService.record({
      action: AUDIT_ACTION.UPDATE,
      entity: AUDIT_ENTITY.INVENTORY_SOURCE,
      entityId: id,
      before: { name: before.name, mapping: before.mapping },
      after: { name, mapping },
    });
    const [source, counts] = [await this.source(id), await this.sourcesRepository.counts()];
    return { ...source, counts: countsOf(counts, id) };
  }

  async fields(id: string): Promise<SourceField[]> {
    const { mapping } = await this.source(id);
    const payloads = await this.sourcesRepository.newestPayloads(id);
    return sourceFields(payloads, mapping as SourceMapping);
  }

  async records(
    id: string,
    { status, page, limit }: ListRecordsDto,
  ): Promise<PaginatedList<RecordItem>> {
    await this.source(id);
    const [items, total] = await this.sourcesRepository.records(id, status, { page, limit });
    return toPaginatedList(items, total, { page, limit });
  }

  private async source(id: string): Promise<SourceRow> {
    const source = await this.sourcesRepository.find(id);
    if (!source) {
      throw new AppException(ERROR_CODE.NOT_FOUND);
    }
    return source;
  }
}
