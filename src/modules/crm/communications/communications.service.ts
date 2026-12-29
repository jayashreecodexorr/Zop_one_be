import { Injectable } from '@nestjs/common';
import { ERROR_CODE, MESSAGES } from '@common/constants';
import { AppException } from '@common/utils/app.exception';
import { omitKeys } from '@common/utils/object.util';
import { AttachmentsService } from '../records/attachments.service';
import { RecordsService } from '../records/records.service';
import type { LeadRef } from '../records/records.types';
import { invalid, refuse } from '../records/records.util';
import { CommunicationsRepository } from './communications.repository';
import type {
  CommunicationRow,
  CreateCommunicationDto,
  ListCommunicationsDto,
  UpdateCommunicationDto,
} from './communications.types';

/** Customer messages and calls. Staff notes and system events are kept apart. */
@Injectable()
export class CommunicationsService {
  constructor(
    private readonly communicationsRepository: CommunicationsRepository,
    private readonly recordsService: RecordsService,
    private readonly attachmentsService: AttachmentsService,
  ) {}

  async list(leadId: string, { channel }: ListCommunicationsDto) {
    await this.recordsService.lead(leadId);
    return this.present(await this.communicationsRepository.list(leadId, channel));
  }

  async create(leadId: string, dto: CreateCommunicationDto) {
    const lead = await this.recordsService.lead(leadId);
    const same =
      dto.providerMessageId &&
      (await this.communicationsRepository.findSame(dto.channel, dto.providerMessageId));
    if (same) {
      if (same.leadId !== leadId) {
        throw new AppException(ERROR_CODE.ALREADY_EXISTS);
      }
      return this.one(same);
    }
    await this.assertAllowed(lead, dto);
    await this.recordsService.assertMembers([dto.senderId]);
    const endpoint = dto.endpoint ?? this.endpointOf(lead, dto.channel);
    if (!endpoint) {
      throw invalid(MESSAGES.DETAIL.PHONE_OR_EMAIL);
    }
    const { stamp } = this.recordsService;
    return this.one(await this.communicationsRepository.create({ lead, dto, endpoint, stamp }));
  }

  async update(id: string, dto: UpdateCommunicationDto) {
    const row = await this.communicationsRepository.find(id);
    if (!row) {
      throw new AppException(ERROR_CODE.NOT_FOUND);
    }
    await this.recordsService.lead(row.leadId);
    await this.recordsService.assertFile(dto.recordingId, [id]);
    await this.communicationsRepository.update(row, dto, this.recordsService.stamp);
    return this.one((await this.communicationsRepository.find(id)) ?? row);
  }

  /** No message goes to a channel the customer closed; a call can still be recorded. */
  private async assertAllowed(
    { customer, customerId }: LeadRef,
    { channel, direction }: CreateCommunicationDto,
  ): Promise<void> {
    if (direction === 'inbound' || channel === 'call') {
      return;
    }
    const isFlagged =
      (channel === 'email' && customer.emailOptOut) || (channel === 'sms' && customer.smsOptOut);
    if (isFlagged || (await this.communicationsRepository.isOptedOut(customerId, channel))) {
      throw refuse(MESSAGES.DETAIL.CHANNEL_CLOSED);
    }
  }

  private endpointOf({ customer }: LeadRef, channel: string): string | null {
    return channel === 'email' ? customer.email : (customer.mobile ?? customer.phone);
  }

  private async one(row: CommunicationRow) {
    const [item] = await this.present([row]);
    return item;
  }

  private async present(rows: CommunicationRow[]) {
    const [files, nameOf] = await Promise.all([
      this.attachmentsService.filesOf(rows.map(({ id }) => id)),
      this.recordsService.nameOf(rows.map(({ senderId }) => senderId)),
    ]);
    return rows.map((row) => ({
      ...omitKeys(row, 'dealerId', 'createdBy', 'updatedBy', 'updatedAt'),
      senderName: row.senderId && nameOf(row.senderId),
      attachments: files.filter(({ recordId }) => recordId === row.id),
    }));
  }
}
