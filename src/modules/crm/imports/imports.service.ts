import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import type { FastifyRequest } from 'fastify';
import { ERROR_CODE, MESSAGES } from '@common/constants';
import { AppException } from '@common/utils/app.exception';
import { TenantContext } from '@middleware/tenant-context';
import { AUDIT_ACTION, AUDIT_ENTITY } from '@modules/audit/audit.constants';
import { AuditService } from '@modules/audit/audit.service';
import { RolesService } from '@modules/roles/roles.service';
import { CustomerImportService } from './customer-import.service';
import { isBinary, parseCsv } from './csv.util';
import { importTypeSchema } from './dto/import.dto';
import { ImportFileRepository } from './import-file.repository';
import {
  columnsOf,
  countOf,
  guessColumns,
  isMappingValid,
  toRecords,
  uniqueHeaders,
} from './import-mapping.util';
import { readUpload } from './import-upload.util';
import { IMPORT_LIMITS, IMPORT_PERMISSION } from './imports.constants';
import type {
  ImportColumn,
  ImportFile,
  ImportMappingDto,
  ImportPlanner,
  ImportPreview,
  ImportResult,
  ImportRowCheck,
  ImportType,
} from './imports.types';
import { LeadImportService } from './lead-import.service';
import { VehicleImportService } from './vehicle-import.service';

const invalid = (detail: string) => new AppException(ERROR_CODE.VALIDATION_FAILED, detail);

const errorsOf = (checks: ImportRowCheck[]) =>
  checks.filter(({ result }) => result === 'error').map(({ row, message }) => ({ row, message }));

/** Upload → check (nothing saved) → import. Duplicates are found in the file and in the database. */
@Injectable()
export class ImportsService {
  private readonly planners: Record<ImportType, ImportPlanner>;

  constructor(
    private readonly importFileRepository: ImportFileRepository,
    private readonly rolesService: RolesService,
    private readonly auditService: AuditService,
    private readonly context: TenantContext,
    leads: LeadImportService,
    customers: CustomerImportService,
    vehicles: VehicleImportService,
  ) {
    this.planners = { leads, customers, inventory: vehicles };
  }

  async preview(request: FastifyRequest): Promise<ImportPreview> {
    const upload = await readUpload(request);
    if (!upload || isBinary(upload.buffer)) {
      throw invalid(MESSAGES.DETAIL.IMPORT_FILE_INVALID);
    }
    const type = importTypeSchema.safeParse(upload.type);
    if (!type.success) {
      throw invalid(MESSAGES.DETAIL.IMPORT_TYPE_INVALID);
    }
    await this.assertAllowed(type.data);
    const [heading, ...rows] = parseCsv(upload.buffer.toString('utf8'));
    if (!heading || !rows.length) {
      throw invalid(MESSAGES.DETAIL.IMPORT_FILE_INVALID);
    }
    if (rows.length > IMPORT_LIMITS.ROWS_MAX) {
      throw invalid(MESSAGES.DETAIL.IMPORT_ROWS_MAX);
    }
    const file: ImportFile = {
      _id: randomUUID(),
      dealerId: this.context.dealerId,
      userId: this.context.user.userId,
      type: type.data,
      fileName: upload.fileName,
      headers: uniqueHeaders(heading),
      rows,
      expireAt: new Date(Date.now() + IMPORT_LIMITS.KEEP_MS),
    };
    await this.importFileRepository.save(file);
    return this.check(file, guessColumns(file.type, file.headers, rows));
  }

  async validate(dto: ImportMappingDto): Promise<ImportPreview> {
    const file = await this.load(dto);
    return this.check(file, columnsOf(file.headers, file.rows, dto.mapping));
  }

  async run(dto: ImportMappingDto): Promise<ImportResult> {
    const file = await this.load(dto);
    const records = toRecords(file.headers, file.rows, dto.mapping);
    const checks = await this.planners[file.type].run(records, {
      isDryRun: false,
      storeId: dto.storeId,
    });
    await this.importFileRepository.remove(file._id);
    const counts = countOf(checks);
    const totals = {
      created: counts.new,
      updated: counts.update,
      skipped: counts.skip,
      failed: counts.error,
    };
    await this.auditService.record({
      action: AUDIT_ACTION.IMPORT,
      entity: AUDIT_ENTITY.IMPORT,
      entityId: file._id,
      dealerId: file.dealerId,
      after: { type: file.type, fileName: file.fileName, ...totals, rows: checks.length },
    });
    return { ...totals, errors: errorsOf(checks) };
  }

  private async check(file: ImportFile, columns: ImportColumn[]): Promise<ImportPreview> {
    const records = toRecords(file.headers, file.rows, columns);
    const checks = await this.planners[file.type].run(records, { isDryRun: true });
    return {
      fileId: file._id,
      fileName: file.fileName,
      type: file.type,
      columns,
      rows: checks.slice(0, IMPORT_LIMITS.PREVIEW_ROWS),
      counts: countOf(checks),
      totalRows: checks.length,
      errors: errorsOf(checks),
    };
  }

  private async load({ type, fileId, mapping }: ImportMappingDto): Promise<ImportFile> {
    await this.assertAllowed(type);
    const { dealerId, user } = this.context;
    const file = await this.importFileRepository.find(fileId, dealerId, user.userId);
    if (!file || file.type !== type) {
      throw new AppException(ERROR_CODE.LINK_EXPIRED, MESSAGES.DETAIL.IMPORT_FILE_GONE);
    }
    if (!isMappingValid(type, file.headers, mapping)) {
      throw invalid(MESSAGES.DETAIL.IMPORT_MAPPING_INVALID);
    }
    return file;
  }

  /** Files that still wait for their import, of a dealership that is deleted. */
  removeFiles(dealerId: string): Promise<void> {
    return this.importFileRepository.removeAll(dealerId);
  }

  /** Each type has its own permission, so it is checked here and not on the route. */
  private async assertAllowed(type: ImportType): Promise<void> {
    const { roleId, platformRoleId } = this.context.user;
    for (const id of [roleId, platformRoleId]) {
      if (id && (await this.rolesService.hasPermission(id, IMPORT_PERMISSION[type]))) {
        return;
      }
    }
    throw new AppException(ERROR_CODE.FORBIDDEN);
  }
}
