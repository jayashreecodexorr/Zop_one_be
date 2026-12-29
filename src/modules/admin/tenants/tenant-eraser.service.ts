import { Injectable, Logger } from '@nestjs/common';
import { ImportsService } from '@modules/crm/imports/imports.service';
import { FileStoreService } from '@modules/crm/records/file-store.service';
import { PartnerLogService } from '@modules/partner/partner-log.service';
import { LogoService } from './logo.service';
import { TenantEraserRepository } from './tenant-eraser.repository';

/** Hard delete: the dealership, its data, its files and the logins of its people. */
@Injectable()
export class TenantEraserService {
  private readonly logger = new Logger(TenantEraserService.name);

  constructor(
    private readonly eraserRepository: TenantEraserRepository,
    private readonly fileStore: FileStoreService,
    private readonly logoService: LogoService,
    private readonly importsService: ImportsService,
    private readonly partnerLogService: PartnerLogService,
  ) {}

  /** False when the dealership is active or already gone; nothing is deleted then. */
  async erase(dealerId: string): Promise<boolean> {
    const files = await this.eraserRepository.erase(dealerId);
    if (!files) {
      return false;
    }
    // The dealership is gone by now, so what fails here is logged and does not fail the request
    const results = await Promise.allSettled([
      this.fileStore.remove(files.storageKeys),
      this.logoService.remove(files.logoUrl),
      this.importsService.removeFiles(dealerId),
      this.partnerLogService.removeAll(dealerId),
    ]);
    for (const result of results) {
      if (result.status === 'rejected') {
        this.logger.error(`Left over from dealership ${dealerId}: ${String(result.reason)}`);
      }
    }
    return true;
  }
}
