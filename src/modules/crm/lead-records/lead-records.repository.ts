import { Injectable } from '@nestjs/common';
import type { TenantTx } from '@common/types/repository.types';
import { omitKeys } from '@common/utils/object.util';
import { BaseRepository } from '@database/base.repository';
import type { Stamp } from '../records/records.types';
import { assertSaved, logActivity } from '../records/records.util';
import { FULFILLED } from './lead-records.constants';
import type {
  CreateInquiryDto,
  CreateItemDto,
  CreatePreferenceDto,
  InquiryRow,
  ItemRow,
  PreferenceRow,
  RecordTarget,
  UpdateItemDto,
  UpdatePreferenceDto,
} from './lead-records.types';

const words = (code: string): string => code.replaceAll('_', ' ');

@Injectable()
export class LeadRecordsRepository extends BaseRepository {
  inquiries(leadId: string): Promise<InquiryRow[]> {
    return this.db.inquiry.findMany({
      where: { leadId },
      orderBy: [{ receivedAt: 'desc' }, { id: 'desc' }],
    });
  }

  findSameInquiry(
    storeId: string,
    sourceId: string,
    externalId: string,
  ): Promise<InquiryRow | null> {
    return this.db.inquiry.findFirst({ where: { storeId, sourceId, externalId } });
  }

  /** Channels of the linked messages, by communication id. */
  async channelsOf(ids: string[]): Promise<Map<string, string>> {
    const rows = await this.db.communication.findMany({
      where: { id: { in: ids } },
      select: { id: true, channel: true },
    });
    return new Map(rows.map(({ id, channel }) => [id, channel]));
  }

  async vehicleNames(ids: string[]): Promise<Map<string, string>> {
    const rows = await this.db.leadVehicle.findMany({
      where: { id: { in: ids } },
      select: { id: true, name: true },
    });
    return new Map(rows.map(({ id, name }) => [id, name]));
  }

  async addInquiry({ lead, stamp }: RecordTarget, dto: CreateInquiryDto): Promise<void> {
    await this.db.$transaction(async (tx) => {
      const { id } = await tx.inquiry.create({
        data: { ...stamp, ...dto, leadId: lead.id, storeId: lead.storeId },
      });
      const summary = `Inquiry from ${words(dto.sourceId)}`;
      await this.log(tx, lead.id, stamp, 'inquiry', id, 'inquiry_received', summary);
    });
  }

  preferences(leadId: string): Promise<PreferenceRow[]> {
    return this.db.vehiclePreference.findMany({
      where: { leadId },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    });
  }

  findPreference(id: string): Promise<PreferenceRow | null> {
    return this.db.vehiclePreference.findFirst({ where: { id } });
  }

  async addPreference({ lead, stamp }: RecordTarget, dto: CreatePreferenceDto): Promise<void> {
    await this.db.vehiclePreference.create({ data: { ...stamp, ...dto, leadId: lead.id } });
  }

  async updatePreference(
    row: PreferenceRow,
    dto: UpdatePreferenceDto,
    { updatedBy }: Stamp,
  ): Promise<void> {
    const { count } = await this.db.vehiclePreference.updateMany({
      where: { id: row.id, rowVersion: dto.rowVersion ?? row.rowVersion },
      data: { ...omitKeys(dto, 'rowVersion'), updatedBy, rowVersion: { increment: 1 } },
    });
    assertSaved(count);
  }

  async deletePreference(id: string): Promise<void> {
    await this.db.vehiclePreference.deleteMany({ where: { id } });
  }

  items(leadId: string): Promise<ItemRow[]> {
    return this.db.leadRequestedItem.findMany({
      where: { leadId },
      orderBy: { documentType: 'asc' },
    });
  }

  findItem(id: string): Promise<ItemRow | null> {
    return this.db.leadRequestedItem.findFirst({ where: { id } });
  }

  async addItem({ lead, stamp }: RecordTarget, dto: CreateItemDto): Promise<void> {
    await this.db.$transaction(async (tx) => {
      const { id } = await tx.leadRequestedItem.create({
        data: { ...dto, leadId: lead.id, status: 'requested', requestedAt: new Date() },
      });
      const summary = `${words(dto.documentType)} requested`;
      await this.log(tx, lead.id, stamp, 'requested_item', id, 'item_requested', summary);
    });
  }

  async updateItem(row: ItemRow, dto: UpdateItemDto, stamp: Stamp): Promise<void> {
    const status = dto.status ?? row.status;
    const isNew = status !== row.status;
    await this.db.$transaction(async (tx) => {
      await tx.leadRequestedItem.updateMany({
        where: { id: row.id },
        data: {
          ...dto,
          ...(isNew && status === 'requested' ? { requestedAt: new Date(), receivedAt: null } : {}),
          ...(isNew && FULFILLED.includes(status) && !row.receivedAt
            ? { receivedAt: new Date() }
            : {}),
        },
      });
      const summary = `${words(row.documentType)}: ${status}`;
      const code = `item_${status}`;
      await this.log(tx, row.leadId, stamp, 'requested_item', row.id, code, summary);
    });
  }

  private log(
    tx: TenantTx,
    leadId: string,
    { dealerId, updatedBy }: Stamp,
    recordType: string,
    recordId: string,
    eventCode: string,
    summary: string,
  ): Promise<unknown> {
    const draft = { dealerId, actorId: updatedBy, leadId, recordType, recordId };
    return logActivity(tx, { ...draft, eventCode, summary });
  }
}
