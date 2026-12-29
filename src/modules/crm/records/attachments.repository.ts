import { Injectable } from '@nestjs/common';
import { BaseRepository } from '@database/base.repository';
import { PrismaService } from '@database/prisma.service';
import { TenantContext } from '@middleware/tenant-context';
import type {
  AttachmentRow,
  FileTarget,
  ReceivedFile,
  RecordFilterDto,
  Stamp,
} from './records.types';
import { logActivity } from './records.util';

const NEWEST = [{ createdAt: 'desc' as const }, { id: 'desc' as const }];

@Injectable()
export class AttachmentsRepository extends BaseRepository {
  constructor(
    private readonly prisma: PrismaService,
    context: TenantContext,
  ) {
    super(prisma, context);
  }

  list(leadId: string, filter: RecordFilterDto): Promise<AttachmentRow[]> {
    return this.db.attachment.findMany({
      where: { leadId, deletedAt: null, ...filter },
      orderBy: NEWEST,
    });
  }

  listOf(recordIds: string[]): Promise<AttachmentRow[]> {
    return this.db.attachment.findMany({
      where: { recordId: { in: recordIds }, deletedAt: null },
      orderBy: NEWEST,
    });
  }

  find(id: string): Promise<AttachmentRow | null> {
    return this.db.attachment.findFirst({ where: { id, deletedAt: null } });
  }

  /** For a signed link: it has no login, so the signature is what allows it. */
  findSigned(id: string): Promise<AttachmentRow | null> {
    return this.prisma.attachment.findFirst({ where: { id, deletedAt: null } });
  }

  async hasRequest(id: string, leadId: string): Promise<boolean> {
    return (await this.db.leadRequestedItem.count({ where: { id, leadId } })) > 0;
  }

  /** The file with its activity; a file that answers a request marks it received. */
  create(
    { dealerId, createdBy }: Stamp,
    target: FileTarget,
    { fileName, mimeType, buffer }: ReceivedFile,
    storageKey: string,
  ): Promise<AttachmentRow> {
    return this.db.$transaction(async (tx) => {
      const row = await tx.attachment.create({
        data: {
          ...target,
          dealerId,
          createdBy,
          fileName,
          mimeType,
          sizeBytes: buffer.length,
          storageKey,
        },
      });
      if (target.requestId) {
        await tx.leadRequestedItem.updateMany({
          where: { id: target.requestId },
          data: { status: 'received', receivedAt: new Date(), reason: null },
        });
      }
      await logActivity(tx, {
        dealerId,
        actorId: createdBy,
        leadId: target.leadId,
        recordType: target.recordType,
        recordId: target.recordId,
        eventCode: 'file_uploaded',
        summary: `File uploaded: ${target.category.replaceAll('_', ' ')}`,
      });
      return row;
    });
  }

  remove(row: AttachmentRow, actorId: string): Promise<void> {
    return this.db.$transaction(async (tx) => {
      await tx.attachment.updateMany({ where: { id: row.id }, data: { deletedAt: new Date() } });
      await tx.appraisalPhoto.deleteMany({ where: { attachmentId: row.id } });
      await logActivity(tx, {
        dealerId: row.dealerId,
        actorId,
        leadId: row.leadId,
        recordType: row.recordType,
        recordId: row.recordId,
        eventCode: 'file_removed',
        summary: `File removed: ${row.category.replaceAll('_', ' ')}`,
      });
    });
  }

  /** Who opened a private file; the content and name are not written. */
  async logOpened(row: AttachmentRow, actorId: string): Promise<void> {
    await this.prisma.activity.create({
      data: {
        dealerId: row.dealerId,
        actorId,
        leadId: row.leadId,
        recordType: row.recordType,
        recordId: row.recordId,
        eventCode: 'file_opened',
        summary: `File opened: ${row.category.replaceAll('_', ' ')}`,
        occurredAt: new Date(),
      },
    });
  }
}
