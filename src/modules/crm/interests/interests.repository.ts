import { Injectable } from '@nestjs/common';
import type { TenantTx } from '@common/types/repository.types';
import { omitKeys } from '@common/utils/object.util';
import { BaseRepository } from '@database/base.repository';
import type { Stamp } from '../records/records.types';
import { assertSaved, logActivity, reachMilestone } from '../records/records.util';
import { appointmentOfDrive } from '../schedule/drive-appointment.util';
import { endDriveAppointment } from '../schedule/own-appointment.util';
import { freeVehicles } from '../schedule/schedule-sync.util';
import { BEFORE_DRIVE } from './interests.constants';
import {
  INTEREST_INCLUDE,
  type CreateInterestDto,
  type DriveChange,
  type DriveRow,
  type InterestRow,
  type UpdateInterestDto,
} from './interests.types';

@Injectable()
export class InterestsRepository extends BaseRepository {
  list(leadId: string): Promise<InterestRow[]> {
    return this.db.leadVehicle.findMany({
      where: { leadId },
      include: INTEREST_INCLUDE,
      orderBy: [{ isPrimary: 'desc' }, { createdAt: 'asc' }, { id: 'asc' }],
    });
  }

  find(id: string): Promise<InterestRow | null> {
    return this.db.leadVehicle.findFirst({ where: { id }, include: INTEREST_INCLUDE });
  }

  findDrive(id: string): Promise<DriveRow | null> {
    return this.db.testDrive.findFirst({ where: { id } });
  }

  findAppointment(id: string, leadId: string) {
    return this.db.appointment.findFirst({ where: { id, leadId } });
  }

  async hasInquiry(id: string, leadId: string): Promise<boolean> {
    return (await this.db.inquiry.count({ where: { id, leadId } })) > 0;
  }

  /** The record id of every activity entry of the records, to count them per vehicle. */
  async activityRecords(recordIds: string[]): Promise<string[]> {
    const rows = await this.db.activity.findMany({
      where: { recordId: { in: recordIds } },
      select: { recordId: true },
    });
    return rows.map(({ recordId }) => recordId);
  }

  /** The lead row is locked first, so the same vehicle sent twice at once is saved once. */
  add(leadId: string, name: string, dto: CreateInterestDto, stamp: Stamp): Promise<void> {
    const { inventoryVehicleId } = dto;
    return this.db.$transaction(async (tx) => {
      await tx.lead.updateMany({ where: { id: leadId }, data: { updatedAt: new Date() } });
      const saved = await tx.leadVehicle.findMany({ where: { leadId } });
      if (saved.some((row) => row.inventoryVehicleId === inventoryVehicleId)) {
        return;
      }
      const isPrimary = dto.isPrimary || !saved.length;
      if (isPrimary) {
        await this.clearPrimary(tx, leadId);
      }
      const { createdBy, updatedBy } = stamp;
      const { id } = await tx.leadVehicle.create({
        data: { ...dto, leadId, name, isPrimary, createdBy, updatedBy },
      });
      await this.log(tx, leadId, id, stamp, 'vehicle_added', `${name} added`);
    });
  }

  update(row: InterestRow, dto: UpdateInterestDto, stamp: Stamp): Promise<void> {
    return this.db.$transaction(async (tx) => {
      if (dto.isPrimary) {
        await this.clearPrimary(tx, row.leadId);
      }
      const { count } = await tx.leadVehicle.updateMany({
        where: { id: row.id, rowVersion: dto.rowVersion ?? row.rowVersion },
        data: {
          ...omitKeys(dto, 'rowVersion'),
          updatedBy: stamp.updatedBy,
          rowVersion: { increment: 1 },
        },
      });
      assertSaved(count);
      const status = dto.status ?? row.status;
      const text = status === row.status ? 'changed' : status.replaceAll('_', ' ');
      await this.log(tx, row.leadId, row.id, stamp, 'vehicle_changed', `${row.name} ${text}`, {
        status: [row.status, status],
      });
    });
  }

  /** A new drive (no drive given), or the change of a saved one. */
  saveDrive(
    interest: InterestRow,
    drive: DriveRow | null,
    dto: DriveChange,
    stamp: Stamp,
  ): Promise<void> {
    const { leadId } = interest;
    return this.db.$transaction(async (tx) => {
      // Locked first, so two drives saved at once do not book two appointments
      await tx.lead.updateMany({ where: { id: leadId }, data: { updatedAt: new Date() } });
      const appointmentId = await this.appointmentOf(tx, leadId, drive, dto, stamp);
      const id = await this.writeDrive(tx, interest, drive, { ...dto, appointmentId }, stamp);
      const status = dto.status ?? drive?.status ?? 'booked';
      if (status !== drive?.status) {
        await this.moveInterest(tx, interest, status, stamp.updatedBy);
        if (drive && (status === 'cancelled' || status === 'no_show')) {
          await endDriveAppointment(tx, drive, status, stamp);
        }
      }
      const summary = `Test drive of ${interest.name}: ${status.replaceAll('_', ' ')}`;
      await logActivity(tx, {
        dealerId: stamp.dealerId,
        actorId: stamp.updatedBy,
        leadId,
        recordType: 'test_drive',
        recordId: id,
        eventCode: `test_drive_${status}`,
        summary,
        changes: { status: [drive?.status ?? null, status] },
      });
    });
  }

  private async writeDrive(
    tx: TenantTx,
    { id: vehicleInterestId, leadId }: InterestRow,
    drive: DriveRow | null,
    { rowVersion = drive?.rowVersion, ...data }: DriveChange,
    stamp: Stamp,
  ): Promise<string> {
    if (!drive) {
      const row = { ...stamp, ...data, leadId, vehicleInterestId };
      return (await tx.testDrive.create({ data: row })).id;
    }
    const { count } = await tx.testDrive.updateMany({
      where: { id: drive.id, rowVersion },
      data: { ...data, updatedBy: stamp.updatedBy, rowVersion: { increment: 1 } },
    });
    assertSaved(count);
    return drive.id;
  }

  /**
   * The appointment of the drive, or undefined to leave it as it is. A booked drive gets the one of
   * its day; an appointment named in the body is used as it is (null: none).
   */
  private async appointmentOf(
    tx: TenantTx,
    leadId: string,
    drive: DriveRow | null,
    { appointmentId, scheduledAt, status: newStatus }: DriveChange,
    stamp: Stamp,
  ): Promise<string | null | undefined> {
    const current = { id: drive?.id, leadId, appointmentId: drive?.appointmentId ?? null };
    if (appointmentId !== undefined) {
      if (appointmentId !== current.appointmentId) {
        await endDriveAppointment(tx, current, 'cancelled', stamp);
      }
      return appointmentId;
    }
    const status = newStatus ?? drive?.status ?? 'booked';
    const at = scheduledAt ?? drive?.scheduledAt;
    const isMoved = at?.getTime() !== drive?.scheduledAt?.getTime();
    if (status !== 'booked' || !at || (drive?.status === 'booked' && !isMoved)) {
      return undefined;
    }
    return appointmentOfDrive(tx, { ...current, at }, stamp);
  }

  private async moveInterest(
    tx: TenantTx,
    { id, leadId }: InterestRow,
    status: string,
    actorId: string,
  ): Promise<void> {
    const isDone = status === 'completed';
    if (isDone || status === 'booked') {
      await tx.leadVehicle.updateMany({
        where: { id, status: { in: [...BEFORE_DRIVE[isDone ? 'completed' : 'booked']] } },
        data: {
          status: isDone ? 'test_driven' : 'test_drive_booked',
          rowVersion: { increment: 1 },
        },
      });
    }
    if (isDone) {
      await reachMilestone(tx, leadId, 'test_drive', actorId);
    } else {
      await freeVehicles(tx, leadId);
    }
  }

  private clearPrimary(tx: TenantTx, leadId: string): Promise<unknown> {
    return tx.leadVehicle.updateMany({
      where: { leadId, isPrimary: true },
      data: { isPrimary: false },
    });
  }

  private log(
    tx: TenantTx,
    leadId: string,
    recordId: string,
    { dealerId, updatedBy }: Stamp,
    eventCode: string,
    summary: string,
    changes?: Record<string, string[]>,
  ): Promise<unknown> {
    const recordType = 'vehicle_interest';
    const draft = { dealerId, actorId: updatedBy, leadId, recordType, recordId };
    return logActivity(tx, { ...draft, eventCode, summary, changes });
  }
}
