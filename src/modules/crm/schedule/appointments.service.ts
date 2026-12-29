import { Injectable } from '@nestjs/common';
import { ERROR_CODE, LIMITS, MESSAGES } from '@common/constants';
import { AppException } from '@common/utils/app.exception';
import { dayRange } from '@common/utils/date.util';
import { APP_CONFIG } from '@config/app.config';
import { RecordsService } from '../records/records.service';
import { invalid, refuse } from '../records/records.util';
import { LocationScopeService } from '../scope/location-scope.service';
import { AppointmentsRepository } from './appointments.repository';
import { UNRESOLVED } from './schedule.constants';
import type {
  AppointmentItem,
  AppointmentRow,
  CalendarDto,
  CreateAppointmentDto,
  UpdateAppointmentDto,
} from './schedule.types';
import { toAppointmentItem } from './schedule.util';

const NOON_HOURS = 12;

/** Noon of a calendar day is on that day in every Canadian time zone. */
const rangeOf = (day: Date) =>
  dayRange(new Date(day.getTime() + NOON_HOURS * LIMITS.HOUR_MS), APP_CONFIG.timeZone);

@Injectable()
export class AppointmentsService {
  constructor(
    private readonly appointmentsRepository: AppointmentsRepository,
    private readonly recordsService: RecordsService,
    private readonly locationScope: LocationScopeService,
  ) {}

  async calendar({ from, to, storeId, ...filters }: CalendarDto) {
    const locationIds = await this.locationScope.resolve(storeId);
    const range = { gte: rangeOf(from).start, lt: rangeOf(to).end };
    const rows = await this.appointmentsRepository.calendar(filters, range, locationIds);
    const people = await this.recordsService.peopleOf(rows.map(({ hostId }) => hostId));
    const now = new Date();
    return {
      items: rows.map((row) => toAppointmentItem(row, people, now)),
      hosts: [...people.values()].sort((a, b) => a.name.localeCompare(b.name)),
    };
  }

  async listOf(leadId: string): Promise<AppointmentItem[]> {
    await this.recordsService.lead(leadId);
    const rows = await this.appointmentsRepository.ofLead(leadId);
    const people = await this.recordsService.peopleOf(rows.map(({ hostId }) => hostId));
    const now = new Date();
    return rows.map((row) => toAppointmentItem(row, people, now));
  }

  async create(leadId: string, dto: CreateAppointmentDto): Promise<AppointmentItem> {
    const lead = await this.recordsService.lead(leadId);
    this.assertTimes(dto.startsAt, dto.endsAt);
    await this.recordsService.assertMembers([dto.hostId]);
    const hostId = dto.hostId ?? lead.ownerId ?? this.recordsService.actorId;
    const target = { lead, stamp: this.recordsService.stamp };
    return this.one(await this.appointmentsRepository.create(target, { ...dto, hostId }));
  }

  /** A new start time books it again: the customer has to confirm the new one. */
  async update(id: string, dto: UpdateAppointmentDto): Promise<AppointmentItem> {
    const row = await this.row(id);
    if (!UNRESOLVED.includes(row.status)) {
      throw refuse(MESSAGES.DETAIL.APPOINTMENT_FINAL);
    }
    const isMoved = !!dto.startsAt && dto.startsAt.getTime() !== row.startsAt.getTime();
    // The old end belongs to the old start
    const change = {
      ...(isMoved ? { status: 'booked' as const, endsAt: null } : {}),
      ...dto,
    };
    this.assertTimes(
      dto.startsAt ?? row.startsAt,
      change.endsAt === undefined ? row.endsAt : change.endsAt,
    );
    await this.recordsService.assertMembers([dto.hostId]);
    await this.appointmentsRepository.update(row, change, this.recordsService.stamp);
    return this.one(id);
  }

  private assertTimes(startsAt: Date, endsAt: Date | null): void {
    if (endsAt && endsAt <= startsAt) {
      throw invalid(MESSAGES.DETAIL.END_BEFORE_START);
    }
  }

  private async row(id: string): Promise<AppointmentRow> {
    const row = await this.appointmentsRepository.find(id);
    if (!row) {
      throw new AppException(ERROR_CODE.NOT_FOUND);
    }
    await this.recordsService.lead(row.leadId);
    return row;
  }

  private async one(id: string): Promise<AppointmentItem> {
    const row = await this.row(id);
    return toAppointmentItem(row, await this.recordsService.peopleOf([row.hostId]), new Date());
  }
}
