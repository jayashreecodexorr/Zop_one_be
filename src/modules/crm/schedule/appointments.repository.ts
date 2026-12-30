import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import type { TenantTx } from '@common/types/repository.types';
import { today } from '@common/utils/day.util';
import { omitKeys } from '@common/utils/object.util';
import { BaseRepository } from '@database/base.repository';
import type { Stamp } from '../records/records.types';
import { assertSaved, reachMilestone } from '../records/records.util';
import { addAppointment, logAppointment, words } from './book-appointment.util';
import { endDrive } from './next-appointment.util';
import { syncSchedule } from './schedule-sync.util';
import {
  APPOINTMENT_INCLUDE,
  type AppointmentRow,
  type AppointmentTarget,
  type CalendarDto,
  type CreateAppointmentDto,
  type TimeRange,
  type UpdateAppointmentDto,
} from './schedule.types';

@Injectable()
export class AppointmentsRepository extends BaseRepository {
  calendar(
    { hostId, appointmentType }: Pick<CalendarDto, 'hostId' | 'appointmentType'>,
    startsAt: TimeRange,
    locationIds: string[],
  ): Promise<AppointmentRow[]> {
    return this.db.appointment.findMany({
      where: {
        startsAt,
        status: { not: 'cancelled' },
        ...(hostId ? { hostId } : {}),
        ...(appointmentType ? { appointmentType } : {}),
        lead: { storeId: { in: locationIds }, deletedAt: null },
      },
      include: APPOINTMENT_INCLUDE,
      orderBy: [{ startsAt: 'asc' }, { id: 'asc' }],
    });
  }

  ofLead(leadId: string): Promise<AppointmentRow[]> {
    return this.db.appointment.findMany({
      where: { leadId },
      include: APPOINTMENT_INCLUDE,
      orderBy: [{ startsAt: 'desc' }, { id: 'desc' }],
    });
  }

  find(id: string): Promise<AppointmentRow | null> {
    return this.db.appointment.findFirst({ where: { id }, include: APPOINTMENT_INCLUDE });
  }

  create({ lead, stamp }: AppointmentTarget, dto: CreateAppointmentDto): Promise<string> {
    return this.db.$transaction(async (tx) => {
      const id = await addAppointment(tx, { ...dto, leadId: lead.id }, stamp);
      await syncSchedule(tx, lead.id);
      return id;
    });
  }

  /** Every reschedule and status stays readable in the activity, with the values before. */
  update(row: AppointmentRow, dto: UpdateAppointmentDto, stamp: Stamp): Promise<void> {
    const status = dto.status ?? row.status;
    const startsAt = dto.startsAt ?? row.startsAt;
    return this.db.$transaction(async (tx) => {
      const { count } = await tx.appointment.updateMany({
        where: { id: row.id, rowVersion: dto.rowVersion ?? row.rowVersion },
        data: {
          ...omitKeys(dto, 'rowVersion'),
          ...(status === 'checked_in' && !row.checkedInAt ? { checkedInAt: new Date() } : {}),
          updatedBy: stamp.updatedBy,
          rowVersion: { increment: 1 },
        },
      });
      assertSaved(count);
      if (dto.startsAt) {
        await tx.testDrive.updateMany({
          where: { appointmentId: row.id, status: 'booked' },
          data: { scheduledAt: startsAt, rowVersion: { increment: 1 } },
        });
      }
      if (status !== row.status) {
        await this.applyStatus(tx, row, status, stamp);
      }
      await syncSchedule(tx, row.leadId);
      const isMoved = startsAt.getTime() !== row.startsAt.getTime();
      const eventCode = isMoved ? 'appointment_moved' : `appointment_${status}`;
      const text = `${words(row.appointmentType)} ${isMoved ? 'moved' : words(status)}`;
      await logAppointment(tx, row, stamp, eventCode, text, {
        startsAt: [row.startsAt.toISOString(), startsAt.toISOString()],
        status: [row.status, status],
      });
    });
  }

  private async applyStatus(
    tx: TenantTx,
    { id, leadId }: AppointmentRow,
    status: string,
    stamp: Stamp,
  ): Promise<void> {
    const leadChanges: Record<string, Prisma.LeadUncheckedUpdateManyInput> = {
      checked_in: {
        isInShowroom: true,
        isBeBack: false,
        isMissedAppointment: false,
        storeVisitDate: today(),
      },
      completed: { isInShowroom: false },
      no_show: { isMissedAppointment: true },
    };
    const data = leadChanges[status];
    if (data) {
      await tx.lead.updateMany({ where: { id: leadId }, data });
    }
    if (status === 'checked_in' || status === 'completed') {
      await reachMilestone(tx, leadId, 'visit', stamp.updatedBy);
    }
    await endDrive(tx, { id, leadId }, status, stamp);
  }
}
