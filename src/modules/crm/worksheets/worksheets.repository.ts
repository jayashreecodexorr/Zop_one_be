import { Injectable } from '@nestjs/common';
import type { TenantTx } from '@common/types/repository.types';
import { BaseRepository } from '@database/base.repository';
import type { Stamp } from '../records/records.types';
import { assertSaved, logActivity, reachMilestone, refuse } from '../records/records.util';
import { MESSAGES } from '@common/constants';
import { REPLACED_STATUSES } from './worksheets.constants';
import {
  INTEREST_REF_INCLUDE,
  VERSION_INCLUDE,
  type InterestRef,
  type VersionData,
  type VersionRow,
  type VersionTarget,
} from './worksheets.types';

const NEWEST = [{ worksheet: { createdAt: 'desc' as const } }, { versionNumber: 'desc' as const }];

@Injectable()
export class WorksheetsRepository extends BaseRepository {
  findInterest(id: string): Promise<InterestRef | null> {
    return this.db.leadVehicle.findFirst({ where: { id }, include: INTEREST_REF_INCLUDE });
  }

  versionsOf(vehicleInterestIds: string[]): Promise<VersionRow[]> {
    return this.db.worksheetVersion.findMany({
      where: { worksheet: { vehicleInterestId: { in: vehicleInterestIds } } },
      include: VERSION_INCLUDE,
      orderBy: NEWEST,
    });
  }

  versionsOfWorksheet(worksheetId: string): Promise<VersionRow[]> {
    return this.db.worksheetVersion.findMany({
      where: { worksheetId },
      include: VERSION_INCLUDE,
      orderBy: NEWEST,
    });
  }

  findVersion(id: string): Promise<VersionRow | null> {
    return this.db.worksheetVersion.findFirst({ where: { id }, include: VERSION_INCLUDE });
  }

  async creditIdOf(leadId: string): Promise<string | null> {
    return (await this.db.creditApplication.findFirst({ where: { leadId } }))?.id ?? null;
  }

  async countLenders(ids: string[]): Promise<number> {
    return this.db.lender.count({ where: { id: { in: ids } } });
  }

  create({ lead, interest, stamp }: VersionTarget, data: VersionData): Promise<string> {
    return this.db.$transaction(async (tx) => {
      const { id } = await tx.worksheet.create({
        data: { ...stamp, leadId: lead.id, vehicleInterestId: interest.id },
      });
      await this.addVersion(tx, id, 1, data, stamp);
      return id;
    });
  }

  /** The unique worksheet and number pair refuses a second revision made at the same moment. */
  revise(latest: VersionRow, data: VersionData, stamp: Stamp): Promise<void> {
    return this.db.$transaction(async (tx) => {
      if (REPLACED_STATUSES.includes(latest.status)) {
        await tx.worksheetVersion.updateMany({
          where: { id: latest.id },
          data: { status: 'superseded', updatedBy: stamp.updatedBy, rowVersion: { increment: 1 } },
        });
      }
      const number = latest.versionNumber + 1;
      await this.addVersion(tx, latest.worksheetId, number, data, stamp);
      await this.log(tx, latest, stamp, 'quote_revised', `version ${number} started`);
    });
  }

  update(row: VersionRow, data: VersionData, stamp: Stamp, rowVersion: number): Promise<void> {
    return this.db.$transaction(async (tx) => {
      const { count } = await tx.worksheetVersion.updateMany({
        where: { id: row.id, rowVersion, status: 'draft' },
        data: { ...data.columns, updatedBy: stamp.updatedBy, rowVersion: { increment: 1 } },
      });
      assertSaved(count);
      await tx.worksheetLine.deleteMany({ where: { worksheetVersionId: row.id } });
      await tx.paymentOption.deleteMany({ where: { worksheetVersionId: row.id } });
      await this.saveLists(tx, row.id, data, stamp);
    });
  }

  setStatus(
    row: VersionRow,
    status: string,
    data: Partial<VersionData['columns']>,
    stamp: Stamp,
  ): Promise<void> {
    return this.db.$transaction(async (tx) => {
      const { count } = await tx.worksheetVersion.updateMany({
        where: { id: row.id, rowVersion: row.rowVersion },
        data: { ...data, status, updatedBy: stamp.updatedBy, rowVersion: { increment: 1 } },
      });
      assertSaved(count);
      const { leadId, vehicleInterestId } = row.worksheet;
      if (status === 'presented') {
        await tx.leadVehicle.updateMany({
          where: { id: vehicleInterestId, status: { notIn: ['purchased', 'not_interested'] } },
          data: { status: 'quoted' },
        });
        await reachMilestone(tx, leadId, 'numbers', stamp.updatedBy);
      }
      const text = `version ${row.versionNumber}: ${status.replaceAll('_', ' ')}`;
      await this.log(tx, row, stamp, `quote_${status}`, text, { status: [row.status, status] });
    });
  }

  /** Only the first deal is saved: a second request at the same moment finds deal_id filled. */
  convert(row: VersionRow, dealId: string, stamp: Stamp): Promise<void> {
    return this.db.$transaction(async (tx) => {
      const { count } = await tx.worksheet.updateMany({
        where: { id: row.worksheetId, dealId: null },
        data: { dealId, updatedBy: stamp.updatedBy, rowVersion: { increment: 1 } },
      });
      if (!count) {
        throw refuse(MESSAGES.DETAIL.QUOTE_CONVERTED);
      }
      await tx.worksheetVersion.updateMany({
        where: { id: row.id },
        data: { status: 'converted', updatedBy: stamp.updatedBy, rowVersion: { increment: 1 } },
      });
      await this.log(tx, row, stamp, 'quote_converted', `became deal ${dealId}`);
    });
  }

  private async addVersion(
    tx: TenantTx,
    worksheetId: string,
    versionNumber: number,
    data: VersionData,
    stamp: Stamp,
  ): Promise<void> {
    const { id } = await tx.worksheetVersion.create({
      data: { ...stamp, ...data.columns, worksheetId, versionNumber },
    });
    await tx.worksheet.updateMany({ where: { id: worksheetId }, data: { latestVersionId: id } });
    await this.saveLists(tx, id, data, stamp);
  }

  private async saveLists(
    tx: TenantTx,
    worksheetVersionId: string,
    { lines, options, selectedOption }: VersionData,
    { dealerId }: Stamp,
  ): Promise<void> {
    await tx.worksheetLine.createMany({
      data: lines.map((line, position) => ({ ...line, dealerId, worksheetVersionId, position })),
    });
    let paymentOptionId: string | null = null;
    for (const [position, option] of options.entries()) {
      const { id } = await tx.paymentOption.create({
        data: { ...option, dealerId, worksheetVersionId, position },
      });
      paymentOptionId = position === selectedOption ? id : paymentOptionId;
    }
    await tx.worksheetVersion.updateMany({
      where: { id: worksheetVersionId },
      data: { paymentOptionId },
    });
  }

  private log(
    tx: TenantTx,
    { id, worksheet }: VersionRow,
    { dealerId, updatedBy }: Stamp,
    eventCode: string,
    text: string,
    changes?: Record<string, string[]>,
  ): Promise<unknown> {
    return logActivity(tx, {
      dealerId,
      actorId: updatedBy,
      leadId: worksheet.leadId,
      recordType: 'worksheet_version',
      recordId: id,
      eventCode,
      summary: `Quote ${worksheet.worksheetNumber} ${text}`,
      changes,
    });
  }
}
