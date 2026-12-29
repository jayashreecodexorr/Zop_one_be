import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import type { TenantTx } from '@common/types/repository.types';
import { omitKeys } from '@common/utils/object.util';
import { BaseRepository } from '@database/base.repository';
import { NEW_STATUSES } from '../leads/leads.constants';
import type { Stamp } from '../records/records.types';
import { assertSaved, invalid, logActivity, reachMilestone } from '../records/records.util';
import { MESSAGES } from '@common/constants';
import type {
  CommunicationRow,
  NewCommunication,
  UpdateCommunicationDto,
} from './communications.types';

/** A reply of the customer or a connected call; an attempt is not a contact. */
const isContact = ({
  direction,
  callResult,
  channel,
}: Pick<CommunicationRow, 'direction' | 'callResult' | 'channel'>): boolean =>
  channel === 'call' ? callResult === 'connected' : direction === 'inbound';

@Injectable()
export class CommunicationsRepository extends BaseRepository {
  list(leadId: string, channel: string | undefined): Promise<CommunicationRow[]> {
    return this.db.communication.findMany({
      where: { leadId, channel },
      orderBy: [{ occurredAt: 'asc' }, { id: 'asc' }],
    });
  }

  find(id: string): Promise<CommunicationRow | null> {
    return this.db.communication.findFirst({ where: { id } });
  }

  findSame(channel: string, providerMessageId: string): Promise<CommunicationRow | null> {
    return this.db.communication.findFirst({ where: { channel, providerMessageId } });
  }

  /** The latest preference of the customer for the channel says opted out. */
  async isOptedOut(customerId: string, channel: string): Promise<boolean> {
    const latest = await this.db.contactPreference.findFirst({
      where: { customerId, channel },
      orderBy: [{ effectiveAt: 'desc' }, { createdAt: 'desc' }],
    });
    return latest?.preference === 'opted_out';
  }

  create({ lead, stamp, dto, endpoint }: NewCommunication): Promise<CommunicationRow> {
    const { attachments, senderId, ...data } = dto;
    const isOutbound = dto.direction === 'outbound';
    return this.db.$transaction(async (tx) => {
      const row = await tx.communication.create({
        data: {
          ...stamp,
          ...data,
          endpoint,
          senderId: isOutbound ? (senderId ?? stamp.createdBy) : null,
          leadId: lead.id,
        },
      });
      if (attachments.length) {
        const { count } = await tx.attachment.updateMany({
          where: { id: { in: attachments }, leadId: lead.id, recordType: 'lead', deletedAt: null },
          data: {
            recordType: 'communication',
            recordId: row.id,
            category: 'message_attachment',
          },
        });
        if (count < new Set(attachments).size) {
          throw invalid(MESSAGES.DETAIL.RECORD_MISSING);
        }
      }
      await this.touchLead(tx, row, stamp);
      return row;
    });
  }

  update(row: CommunicationRow, dto: UpdateCommunicationDto, stamp: Stamp): Promise<void> {
    return this.db.$transaction(async (tx) => {
      const { count } = await tx.communication.updateMany({
        where: { id: row.id, rowVersion: dto.rowVersion ?? row.rowVersion },
        data: {
          ...omitKeys(dto, 'rowVersion'),
          updatedBy: stamp.updatedBy,
          rowVersion: { increment: 1 },
        },
      });
      assertSaved(count);
      const saved = { ...row, ...omitKeys(dto, 'rowVersion') };
      if (isContact(saved) && !isContact(row)) {
        await this.touchLead(tx, saved, stamp);
      }
    });
  }

  /** An imported old message never moves the latest times back. */
  private async touchLead(tx: TenantTx, row: CommunicationRow, stamp: Stamp): Promise<void> {
    const { leadId, occurredAt, channel, direction } = row;
    const lead = await tx.lead.findFirst({ where: { id: leadId } });
    const isLater = (at: Date | null | undefined) => !at || occurredAt > at;
    const isReached = isContact(row);
    const isNew = !!lead && NEW_STATUSES.includes(lead.statusCode);
    const data: Prisma.LeadUncheckedUpdateManyInput = {
      ...(isLater(lead?.lastActivityAt)
        ? {
            lastActivityAt: occurredAt,
            lastActivityChannel:
              channel as Prisma.LeadUncheckedUpdateManyInput['lastActivityChannel'],
          }
        : {}),
      ...(isReached && isLater(lead?.lastContactAt) ? { lastContactAt: occurredAt } : {}),
      ...(direction === 'inbound' ? { isUnread: true } : {}),
      ...(isReached && isNew ? { statusCode: 'working' } : {}),
    };
    await tx.lead.updateMany({ where: { id: leadId }, data });
    if (isReached) {
      await reachMilestone(tx, leadId, 'contacted', stamp.updatedBy);
    }
    if (isReached && isNew) {
      await logActivity(tx, {
        dealerId: stamp.dealerId,
        actorId: stamp.updatedBy,
        leadId,
        recordType: 'lead',
        recordId: leadId,
        eventCode: 'lead_status',
        summary: 'lead status: working',
        changes: { statusCode: [lead.statusCode, 'working'] },
      });
    }
  }
}
