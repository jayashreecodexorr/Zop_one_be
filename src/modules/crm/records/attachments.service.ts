import { Injectable } from '@nestjs/common';
import type { FastifyRequest } from 'fastify';
import { ERROR_CODE, LIMITS, MESSAGES } from '@common/constants';
import { AppException } from '@common/utils/app.exception';
import { isSignatureOf, signText } from '@common/utils/encryption.util';
import { UPLOADS_CONFIG } from '@config/app.config';
import { AttachmentsRepository } from './attachments.repository';
import { FileStoreService } from './file-store.service';
import { CATEGORIES_OF, IMAGE_PREFIX, RESTRICTED_RECORDS } from './records.constants';
import { RecordsService } from './records.service';
import type {
  AttachmentRow,
  FileLinkDto,
  FileTarget,
  ReceivedFile,
  RecordFilterDto,
  StoredFile,
  UploadDto,
} from './records.types';
import { invalid } from './records.util';

const linkText = (id: string, user: string, expires: number): string => `${id}.${user}.${expires}`;

/** Private files of a lead and its records. A file has the access of the record it is on. */
@Injectable()
export class AttachmentsService {
  constructor(
    private readonly attachmentsRepository: AttachmentsRepository,
    private readonly fileStore: FileStoreService,
    private readonly recordsService: RecordsService,
  ) {}

  async list(leadId: string, filter: RecordFilterDto): Promise<StoredFile[]> {
    await this.recordsService.lead(leadId);
    const canSeeCredit = await this.recordsService.canSeeCredit();
    const rows = await this.attachmentsRepository.list(leadId, filter);
    return this.toFiles(
      rows.filter(({ recordType }) => canSeeCredit || !RESTRICTED_RECORDS.includes(recordType)),
    );
  }

  /** Files of the records, newest first, without a permission check: the caller has made it. */
  async filesOf(recordIds: string[]): Promise<StoredFile[]> {
    return this.toFiles(await this.attachmentsRepository.listOf(recordIds));
  }

  async upload(leadId: string, request: FastifyRequest, dto: UploadDto): Promise<StoredFile> {
    await this.recordsService.lead(leadId);
    const { recordType, category, requestId, previousFileId } = dto;
    const recordId = dto.recordId ?? leadId;
    await this.assertAccess(recordType);
    await this.recordsService.assertBelongs(recordType, recordId, leadId);
    if (requestId && !(await this.attachmentsRepository.hasRequest(requestId, leadId))) {
      throw invalid(MESSAGES.DETAIL.RECORD_MISSING);
    }
    const previous = previousFileId && (await this.attachmentsRepository.find(previousFileId));
    if (previousFileId && (!previous || previous.recordId !== recordId)) {
      throw invalid(MESSAGES.DETAIL.RECORD_MISSING);
    }
    return this.add(request, { leadId, recordType, recordId, category, requestId, previousFileId });
  }

  /** Saves the file of the request on a record the caller has already checked. */
  async add(request: FastifyRequest, target: FileTarget, isPhoto = false): Promise<StoredFile> {
    if (!CATEGORIES_OF[target.recordType].includes(target.category)) {
      throw invalid(MESSAGES.DETAIL.CATEGORY_INVALID);
    }
    const file = await this.fileStore.receive(request);
    if (!file || (isPhoto && !file.mimeType.startsWith(IMAGE_PREFIX))) {
      throw invalid(isPhoto ? MESSAGES.DETAIL.PHOTO_INVALID : MESSAGES.DETAIL.FILE_INVALID);
    }
    const key = await this.fileStore.save(file.buffer);
    const { stamp } = this.recordsService;
    const row = await this.attachmentsRepository.create(stamp, target, file, key);
    const [saved] = await this.toFiles([row]);
    if (!saved) {
      throw new AppException(ERROR_CODE.INTERNAL_ERROR);
    }
    return saved;
  }

  /** recordIds limits it to files of those records, for the modules that remove their own files. */
  async remove(id: string, recordIds?: string[]): Promise<void> {
    const row = await this.attachmentsRepository.find(id);
    if (!row || (recordIds && !recordIds.includes(row.recordId))) {
      throw new AppException(ERROR_CODE.NOT_FOUND);
    }
    await this.recordsService.lead(row.leadId);
    await this.assertAccess(row.recordType);
    await this.attachmentsRepository.remove(row, this.recordsService.actorId);
  }

  async open(id: string, { expires, user, signature }: FileLinkDto): Promise<ReceivedFile> {
    const isValid =
      isSignatureOf(signature, linkText(id, user, expires)) &&
      expires * LIMITS.SECOND_MS > Date.now();
    const row = isValid ? await this.attachmentsRepository.findSigned(id) : null;
    if (!row) {
      throw new AppException(ERROR_CODE.LINK_EXPIRED);
    }
    if (RESTRICTED_RECORDS.includes(row.recordType)) {
      await this.attachmentsRepository.logOpened(row, user);
    }
    const buffer = await this.fileStore.read(row.storageKey);
    return { buffer, fileName: row.fileName, mimeType: row.mimeType };
  }

  private async assertAccess(recordType: string): Promise<void> {
    if (RESTRICTED_RECORDS.includes(recordType) && !(await this.recordsService.canSeeCredit())) {
      throw new AppException(ERROR_CODE.FORBIDDEN);
    }
  }

  private async toFiles(rows: AttachmentRow[]): Promise<StoredFile[]> {
    const nameOf = await this.recordsService.nameOf(rows.map(({ createdBy }) => createdBy));
    return rows.map((row) => ({
      id: row.id,
      recordType: row.recordType,
      recordId: row.recordId,
      requestId: row.requestId,
      category: row.category,
      name: row.fileName,
      mimeType: row.mimeType,
      size: row.sizeBytes,
      uploadedBy: nameOf(row.createdBy),
      uploadedAt: row.createdAt,
      previousFileId: row.previousFileId,
      url: this.linkOf(row.id),
    }));
  }

  private linkOf(id: string): string {
    const expires = Math.floor(Date.now() / LIMITS.SECOND_MS) + LIMITS.FILE_LINK_SECONDS;
    const user = this.recordsService.actorId;
    const signature = signText(linkText(id, user, expires));
    return `${UPLOADS_CONFIG.attachmentBaseUrl}${id}/file?expires=${expires}&user=${user}&signature=${signature}`;
  }
}
