import { Injectable } from '@nestjs/common';
import { ERROR_CODE, MESSAGES } from '@common/constants';
import { AppException } from '@common/utils/app.exception';
import { toDay } from '@common/utils/day.util';
import { omitKeys } from '@common/utils/object.util';
import { LeadOptionsService } from '../lead-options/lead-options.service';
import { RecordsService } from '../records/records.service';
import { invalid } from '../records/records.util';
import { FULFILLED } from './lead-records.constants';
import { LeadRecordsRepository } from './lead-records.repository';
import type {
  CreateInquiryDto,
  CreateItemDto,
  CreatePreferenceDto,
  PreferenceRow,
  PreferredVehicle,
  RecordTarget,
  UpdateItemDto,
  UpdatePreferenceDto,
} from './lead-records.types';

const NEEDS_REASON: readonly string[] = ['rejected', 'waived'];

/** Short lists of a lead. Every change answers with the whole list. */
@Injectable()
export class LeadRecordsService {
  constructor(
    private readonly leadRecordsRepository: LeadRecordsRepository,
    private readonly recordsService: RecordsService,
    private readonly leadOptions: LeadOptionsService,
  ) {}

  async inquiries(leadId: string) {
    await this.recordsService.lead(leadId);
    const rows = await this.leadRecordsRepository.inquiries(leadId);
    const [channels, vehicles] = await Promise.all([
      this.leadRecordsRepository.channelsOf(rows.flatMap((row) => row.communicationId ?? [])),
      this.leadRecordsRepository.vehicleNames(rows.flatMap((row) => row.vehicleInterestId ?? [])),
    ]);
    return rows.map((row) => ({
      ...omitKeys(row, 'dealerId', 'createdBy', 'updatedBy', 'updatedAt'),
      channel: (row.communicationId && channels.get(row.communicationId)) || null,
      vehicle: (row.vehicleInterestId && vehicles.get(row.vehicleInterestId)) || null,
    }));
  }

  async addInquiry(leadId: string, dto: CreateInquiryDto) {
    const target = await this.target(leadId);
    const { externalId, sourceId } = dto;
    const { storeId } = target.lead;
    const same =
      externalId &&
      (await this.leadRecordsRepository.findSameInquiry(storeId, sourceId, externalId));
    if (same && same.leadId !== leadId) {
      throw new AppException(ERROR_CODE.ALREADY_EXISTS);
    }
    if (!same) {
      const { vehicleInterestId, communicationId, inquiryType, campaignId } = dto;
      await this.leadOptions.assertChoices({
        lead_source: sourceId,
        campaign: campaignId,
        inquiry_type: inquiryType,
      });
      await this.recordsService.assertBelongs('vehicle_interest', vehicleInterestId, leadId);
      await this.recordsService.assertBelongs('communication', communicationId, leadId);
      await this.leadRecordsRepository.addInquiry(target, dto);
    }
    return this.inquiries(leadId);
  }

  async preferences(leadId: string) {
    await this.recordsService.lead(leadId);
    const rows = await this.leadRecordsRepository.preferences(leadId);
    return rows.map((row) => omitKeys(row, 'dealerId', 'createdBy', 'updatedBy', 'updatedAt'));
  }

  async addPreference(leadId: string, dto: CreatePreferenceDto) {
    await this.assertMake(dto);
    await this.leadRecordsRepository.addPreference(await this.target(leadId), dto);
    return this.preferences(leadId);
  }

  async updatePreference(id: string, dto: UpdatePreferenceDto) {
    const row = await this.preference(id);
    await this.assertMake({ ...row, ...dto });
    await this.leadRecordsRepository.updatePreference(row, dto, this.recordsService.stamp);
    return this.preferences(row.leadId);
  }

  async deletePreference(id: string) {
    const row = await this.preference(id);
    await this.leadRecordsRepository.deletePreference(id);
    return this.preferences(row.leadId);
  }

  async items(leadId: string) {
    await this.recordsService.lead(leadId);
    const [rows, documents] = await Promise.all([
      this.leadRecordsRepository.items(leadId),
      this.leadOptions.list('document_type'),
    ]);
    const order = documents.map(({ code }) => code);
    return {
      items: rows
        .map((row) => ({ ...omitKeys(row, 'updatedAt'), dueOn: toDay(row.dueOn) }))
        .sort((a, b) => order.indexOf(a.documentType) - order.indexOf(b.documentType)),
      fulfilled: rows.filter(({ status }) => FULFILLED.includes(status)).length,
      total: rows.filter(({ status }) => status !== 'waived').length,
    };
  }

  async addItem(leadId: string, dto: CreateItemDto) {
    await this.leadOptions.assertCodes('document_type', [dto.documentType]);
    const target = await this.target(leadId);
    const rows = await this.leadRecordsRepository.items(leadId);
    if (rows.some(({ documentType }) => documentType === dto.documentType)) {
      throw new AppException(ERROR_CODE.ALREADY_EXISTS, MESSAGES.DETAIL.ITEM_EXISTS);
    }
    await this.leadRecordsRepository.addItem(target, dto);
    return this.items(leadId);
  }

  async updateItem(id: string, dto: UpdateItemDto) {
    const row = await this.leadRecordsRepository.findItem(id);
    if (!row) {
      throw new AppException(ERROR_CODE.NOT_FOUND);
    }
    await this.recordsService.lead(row.leadId);
    const { status, reason } = { ...row, ...dto };
    if (NEEDS_REASON.includes(status) && !reason) {
      throw invalid(MESSAGES.DETAIL.ITEM_REASON);
    }
    await this.leadRecordsRepository.updateItem(row, dto, this.recordsService.stamp);
    return this.items(row.leadId);
  }

  private async assertMake({ makeId, modelId }: PreferredVehicle): Promise<void> {
    if (modelId && !makeId) {
      throw invalid(MESSAGES.DETAIL.MAKE_REQUIRED);
    }
    await this.leadOptions.assertChoices({ vehicle_make: makeId, vehicle_model: modelId });
  }

  private async preference(id: string): Promise<PreferenceRow> {
    const row = await this.leadRecordsRepository.findPreference(id);
    if (!row) {
      throw new AppException(ERROR_CODE.NOT_FOUND);
    }
    await this.recordsService.lead(row.leadId);
    return row;
  }

  private async target(leadId: string): Promise<RecordTarget> {
    return { lead: await this.recordsService.lead(leadId), stamp: this.recordsService.stamp };
  }
}
