import { Injectable } from '@nestjs/common';
import { ERROR_CODE, MESSAGES } from '@common/constants';
import { AppException } from '@common/utils/app.exception';
import { RecordsService } from '../records/records.service';
import { invalid, refuse } from '../records/records.util';
import { ReceiptsRepository } from './receipts.repository';
import type { CreateReceiptDto, ReceiptList, ReceiptRow, UpdateReceiptDto } from './receipts.types';
import { downPaymentReceived, verifiedTotal } from './receipts.util';

@Injectable()
export class ReceiptsService {
  constructor(
    private readonly receiptsRepository: ReceiptsRepository,
    private readonly recordsService: RecordsService,
  ) {}

  async list(leadId: string): Promise<ReceiptList> {
    await this.recordsService.lead(leadId);
    const items = await this.receiptsRepository.list(leadId);
    return {
      items,
      verifiedTotal: verifiedTotal(items),
      downPaymentReceived: downPaymentReceived(items),
    };
  }

  /** Every receipt of a lead the caller has already checked. */
  rowsOf(leadId: string): Promise<ReceiptRow[]> {
    return this.receiptsRepository.list(leadId);
  }

  async create(leadId: string, dto: CreateReceiptDto): Promise<ReceiptRow> {
    const lead = await this.recordsService.lead(leadId);
    await this.recordsService.assertBelongs('vehicle_interest', dto.vehicleInterestId, leadId);
    const receipt = { lead, dto, stamp: this.recordsService.stamp };
    const same = await this.receiptsRepository.findSame(receipt);
    if (!same) {
      return this.receiptsRepository.create(receipt);
    }
    if (same.leadId !== leadId) {
      throw new AppException(ERROR_CODE.ALREADY_EXISTS);
    }
    return same;
  }

  async update(id: string, dto: UpdateReceiptDto): Promise<ReceiptRow> {
    const row = await this.receiptsRepository.find(id);
    if (!row) {
      throw new AppException(ERROR_CODE.NOT_FOUND);
    }
    await this.recordsService.lead(row.leadId);
    await this.recordsService.assertBelongs('vehicle_interest', dto.vehicleInterestId, row.leadId);
    const isChanged = dto.status !== undefined && dto.status !== row.status;
    if (row.status === 'voided' || (isChanged && dto.status === 'pending')) {
      throw refuse(MESSAGES.DETAIL.RECEIPT_FINAL);
    }
    const isMoved =
      dto.vehicleInterestId !== undefined && dto.vehicleInterestId !== row.vehicleInterestId;
    if (isMoved && row.vehicleInterestId && !dto.allocationNote) {
      throw invalid(MESSAGES.DETAIL.RECEIPT_NOTE);
    }
    await this.recordsService.assertFile(dto.proofId, [row.id]);
    return this.receiptsRepository.update(row, dto, this.recordsService.actorId);
  }
}
