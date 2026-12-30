import { Injectable } from '@nestjs/common';
import { MESSAGES } from '@common/constants';
import type { TenantTx } from '@common/types/repository.types';
import { BaseRepository } from '@database/base.repository';
import type { LeadRef, Stamp } from '../records/records.types';
import { assertSaved, invalid, logActivity } from '../records/records.util';
import { LINKED_DOCUMENTS } from './appraisals.constants';
import {
  APPRAISAL_INCLUDE,
  type AppraisalRow,
  type CreateAppraisalDto,
  type CreateOfferDto,
  type LienDto,
  type LogText,
  type OfferRow,
  type UpdateAppraisalDto,
  type UpdateOfferDto,
} from './appraisals.types';

const label = (code: string | null): string => (code ?? 'none').replaceAll('_', ' ');

@Injectable()
export class AppraisalsRepository extends BaseRepository {
  list(leadId: string): Promise<AppraisalRow[]> {
    return this.db.appraisal.findMany({
      where: { leadId },
      include: APPRAISAL_INCLUDE,
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    });
  }

  find(id: string): Promise<AppraisalRow | null> {
    return this.db.appraisal.findFirst({ where: { id }, include: APPRAISAL_INCLUDE });
  }

  create(lead: LeadRef, dto: CreateAppraisalDto, stamp: Stamp): Promise<string> {
    return this.db.$transaction(async (tx) => {
      const row = await tx.appraisal.create({
        data: {
          ...stamp,
          leadId: lead.id,
          sourceId: lead.sourceId,
          appraiserId: stamp.createdBy,
          statusCode: 'new_request',
          ...dto,
        },
      });
      const summary = `Appraisal ${row.reference} created`;
      await this.log(tx, row, stamp, { eventCode: 'appraisal_created', summary });
      return row.id;
    });
  }

  update(row: AppraisalRow, dto: UpdateAppraisalDto, stamp: Stamp): Promise<void> {
    const { rowVersion = row.rowVersion, liens, ...data } = dto;
    return this.db.$transaction(async (tx) => {
      const { count } = await tx.appraisal.updateMany({
        where: { id: row.id, rowVersion },
        data: { ...data, updatedBy: stamp.updatedBy, rowVersion: { increment: 1 } },
      });
      assertSaved(count);
      if (liens) {
        await this.saveLiens(tx, row, liens, stamp);
      }
      const isMoved = dto.statusCode !== undefined && dto.statusCode !== row.statusCode;
      await this.log(tx, row, stamp, {
        eventCode: isMoved ? 'appraisal_status_changed' : 'appraisal_changed',
        summary: isMoved
          ? `Appraisal ${row.reference}: ${label(dto.statusCode ?? null)}`
          : `Appraisal ${row.reference} changed`,
        changes: isMoved ? { statusCode: [row.statusCode, dto.statusCode ?? null] } : undefined,
      });
    });
  }

  /** The offer and the appraisal change together; the appraisal row is locked first. */
  addOffer(row: AppraisalRow, dto: CreateOfferDto, stamp: Stamp): Promise<void> {
    return this.db.$transaction(async (tx) => {
      await this.answer(tx, row, dto.response, stamp);
      const offer = await tx.appraisalOffer.create({
        data: { ...stamp, ...dto, appraisalId: row.id },
      });
      await this.logOffer(tx, row, offer, stamp, 'offer_presented');
    });
  }

  updateOffer(
    row: AppraisalRow,
    offer: OfferRow,
    dto: UpdateOfferDto,
    stamp: Stamp,
  ): Promise<void> {
    return this.db.$transaction(async (tx) => {
      await this.answer(tx, row, dto.response ?? offer.response, stamp);
      const saved = await tx.appraisalOffer.update({
        where: { id: offer.id },
        data: { ...dto, updatedBy: stamp.updatedBy, rowVersion: { increment: 1 } },
      });
      await this.logOffer(tx, row, saved, stamp, 'offer_answered');
    });
  }

  addPhoto(
    { id, dealerId, photos }: AppraisalRow,
    attachmentId: string,
    viewCode: string,
    by: string,
  ) {
    const position = photos.filter((photo) => photo.viewCode === viewCode).length + 1;
    return this.db.appraisalPhoto.create({
      data: { dealerId, appraisalId: id, attachmentId, viewCode, position, createdBy: by },
    });
  }

  /** The newest inspection, CARFAX or ownership document is the one of the appraisal. */
  async linkDocument(id: string, category: string, attachmentId: string): Promise<void> {
    const column = LINKED_DOCUMENTS[category];
    if (column) {
      await this.db.appraisal.updateMany({ where: { id }, data: { [column]: attachmentId } });
    }
  }

  private async answer(
    tx: TenantTx,
    row: AppraisalRow,
    response: string,
    { updatedBy }: Stamp,
  ): Promise<void> {
    const statuses: Record<string, string> = { accepted: 'accepted', countered: 'negotiating' };
    await tx.appraisal.updateMany({
      where: { id: row.id },
      data: {
        statusCode: statuses[response] ?? 'offer_given',
        updatedBy,
        rowVersion: { increment: 1 },
      },
    });
    if (response === 'accepted') {
      await tx.appraisalOffer.updateMany({
        where: { appraisalId: row.id, response: 'accepted' },
        data: { response: 'declined' },
      });
    }
  }

  private async saveLiens(
    tx: TenantTx,
    { id: appraisalId, liens: saved }: AppraisalRow,
    liens: LienDto[],
    stamp: Stamp,
  ): Promise<void> {
    const kept = liens.flatMap(({ id }) => id ?? []);
    if (kept.some((id) => !saved.some((lien) => lien.id === id))) {
      throw invalid(MESSAGES.DETAIL.RECORD_MISSING);
    }
    await tx.appraisalLien.deleteMany({ where: { appraisalId, id: { notIn: kept } } });
    for (const [position, { id, ...lien }] of liens.entries()) {
      await (id
        ? tx.appraisalLien.updateMany({
            where: { id },
            data: { ...lien, position, updatedBy: stamp.updatedBy, rowVersion: { increment: 1 } },
          })
        : tx.appraisalLien.create({ data: { ...stamp, ...lien, appraisalId, position } }));
    }
  }

  private logOffer(
    tx: TenantTx,
    row: AppraisalRow,
    { id, amount, response }: OfferRow,
    stamp: Stamp,
    eventCode: string,
  ): Promise<unknown> {
    return this.log(tx, row, stamp, {
      eventCode: response === 'accepted' ? 'offer_accepted' : eventCode,
      summary: `Offer of $${amount.toFixed()} on ${row.reference}: ${label(response)}`,
      recordType: 'appraisal_offer',
      recordId: id,
    });
  }

  private log(
    tx: TenantTx,
    { id, leadId }: Pick<AppraisalRow, 'id' | 'leadId'>,
    { dealerId, updatedBy }: Stamp,
    text: LogText,
  ): Promise<unknown> {
    const record = { recordType: 'appraisal', recordId: id };
    return logActivity(tx, { dealerId, actorId: updatedBy, leadId, ...record, ...text });
  }
}
