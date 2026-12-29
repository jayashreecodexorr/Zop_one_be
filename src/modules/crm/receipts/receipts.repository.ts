import { Injectable } from '@nestjs/common';
import { MESSAGES } from '@common/constants';
import type { TenantTx } from '@common/types/repository.types';
import { BaseRepository } from '@database/base.repository';
import { assertSaved, invalid, logActivity, refuse } from '../records/records.util';
import type { NewReceipt, ReceiptRow, UpdateReceiptDto } from './receipts.types';

@Injectable()
export class ReceiptsRepository extends BaseRepository {
  list(leadId: string): Promise<ReceiptRow[]> {
    return this.db.receipt.findMany({
      where: { leadId },
      orderBy: [{ paidAt: 'desc' }, { id: 'desc' }],
    });
  }

  find(id: string): Promise<ReceiptRow | null> {
    return this.db.receipt.findFirst({ where: { id } });
  }

  /** The same payment sent twice; one of another lead of the store is not shown. */
  findSame({ lead, dto }: NewReceipt): Promise<ReceiptRow | null> {
    const { source, externalRef } = dto;
    return this.db.receipt.findFirst({ where: { storeId: lead.storeId, source, externalRef } });
  }

  /** A refund takes over what its original receipt was for. */
  create({ lead, stamp, dto }: NewReceipt): Promise<ReceiptRow> {
    return this.db.$transaction(async (tx) => {
      const original = dto.originalReceiptId
        ? await this.refundable(tx, lead.id, dto.originalReceiptId, dto.amount)
        : null;
      const credit = await tx.creditApplication.findFirst({ where: { leadId: lead.id } });
      const row = await tx.receipt.create({
        data: {
          ...stamp,
          ...dto,
          leadId: lead.id,
          storeId: lead.storeId,
          creditApplicationId: credit?.id ?? null,
          vehicleInterestId: original ? original.vehicleInterestId : dto.vehicleInterestId,
          countsAsDown: original?.countsAsDown ?? (dto.kind === 'down_payment' || dto.countsAsDown),
        },
      });
      await this.log(tx, row, stamp.createdBy, 'receipt_added');
      return row;
    });
  }

  update(row: ReceiptRow, dto: UpdateReceiptDto, actorId: string): Promise<ReceiptRow> {
    const { rowVersion = row.rowVersion, ...data } = dto;
    return this.db.$transaction(async (tx) => {
      const { count } = await tx.receipt.updateMany({
        where: { id: row.id, rowVersion },
        data: { ...data, updatedBy: actorId, rowVersion: { increment: 1 } },
      });
      assertSaved(count);
      if (dto.status === 'verified' && row.originalReceiptId) {
        await this.refundable(tx, row.leadId, row.originalReceiptId, 0);
      }
      if (dto.status === 'voided') {
        await this.assertNoRefunds(tx, row.id);
      }
      const saved = await tx.receipt.findFirstOrThrow({ where: { id: row.id } });
      // Where the money was before stays readable in the activity
      const moved = saved.vehicleInterestId !== row.vehicleInterestId;
      await this.log(tx, saved, actorId, moved ? 'receipt_moved' : 'receipt_changed', {
        status: [row.status, saved.status],
        vehicleInterestId: [row.vehicleInterestId, saved.vehicleInterestId],
      });
      return saved;
    });
  }

  /**
   * The verified original with the refund counted; its row is locked first, so two refunds at once
   * cannot go over the payment.
   */
  private async refundable(
    tx: TenantTx,
    leadId: string,
    id: string,
    extra: number,
  ): Promise<ReceiptRow> {
    await tx.receipt.updateMany({ where: { id, leadId }, data: { updatedAt: new Date() } });
    const original = await tx.receipt.findFirst({ where: { id, leadId } });
    if (!original || original.kind === 'refund' || original.status !== 'verified') {
      throw invalid(MESSAGES.DETAIL.REFUND_ORIGINAL);
    }
    const { _sum: refunded } = await tx.receipt.aggregate({
      where: { originalReceiptId: id, status: { not: 'voided' } },
      _sum: { amount: true },
    });
    if (original.amount.lessThan((refunded.amount?.toNumber() ?? 0) + extra)) {
      throw invalid(MESSAGES.DETAIL.REFUND_TOO_HIGH);
    }
    return original;
  }

  private async assertNoRefunds(tx: TenantTx, id: string): Promise<void> {
    const refunds = { originalReceiptId: id, status: { not: 'voided' } };
    if (await tx.receipt.count({ where: refunds })) {
      throw refuse(MESSAGES.DETAIL.RECEIPT_REFUNDED);
    }
  }

  private log(
    tx: TenantTx,
    row: ReceiptRow,
    actorId: string,
    eventCode: string,
    changes?: Record<string, (string | null)[]>,
  ): Promise<unknown> {
    const kind = row.kind.replaceAll('_', ' ');
    return logActivity(tx, {
      dealerId: row.dealerId,
      actorId,
      leadId: row.leadId,
      recordType: 'receipt',
      recordId: row.id,
      eventCode,
      summary: `Receipt ${row.externalRef}: ${kind} of $${row.amount.toFixed()} (${row.status})`,
      changes,
    });
  }
}
