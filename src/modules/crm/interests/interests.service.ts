import { Injectable } from '@nestjs/common';
import { ERROR_CODE, MESSAGES } from '@common/constants';
import { AppException } from '@common/utils/app.exception';
import { AppraisalsService } from '../appraisals/appraisals.service';
import { InventoryService } from '../inventory/inventory.service';
import { NotesService } from '../notes/notes.service';
import { AttachmentsService } from '../records/attachments.service';
import { RecordsService } from '../records/records.service';
import { invalid } from '../records/records.util';
import { WorksheetsService } from '../worksheets/worksheets.service';
import { InterestsRepository } from './interests.repository';
import type {
  CreateDriveDto,
  CreateInterestDto,
  DriveChange,
  DriveRow,
  InterestLookups,
  InterestRow,
  InterestTrade,
  UpdateDriveDto,
  UpdateInterestDto,
} from './interests.types';
import { assertDrive, recordIdsOf, toInterest } from './interests.util';

/** Vehicles of interest. Every change answers with the whole list of the lead. */
@Injectable()
export class InterestsService {
  constructor(
    private readonly interestsRepository: InterestsRepository,
    private readonly recordsService: RecordsService,
    private readonly inventoryService: InventoryService,
    private readonly attachmentsService: AttachmentsService,
    private readonly notesService: NotesService,
    private readonly appraisalsService: AppraisalsService,
    private readonly worksheetsService: WorksheetsService,
  ) {}

  async list(leadId: string) {
    await this.recordsService.lead(leadId);
    const rows = await this.interestsRepository.list(leadId);
    const [lookups, versions] = await Promise.all([
      this.lookups(leadId, rows),
      this.worksheetsService.versionsOf(
        leadId,
        rows.map(({ id }) => id),
      ),
    ]);
    return rows.map((row) => ({
      ...toInterest(row, lookups),
      worksheets: versions.filter(({ vehicleInterestId }) => vehicleInterestId === row.id),
    }));
  }

  async add(leadId: string, dto: CreateInterestDto) {
    await this.recordsService.lead(leadId);
    await this.assertInquiry(dto.inquiryId, leadId);
    const names = await this.inventoryService.namesOf([dto.inventoryVehicleId]);
    const name = names.get(dto.inventoryVehicleId);
    if (!name) {
      throw invalid(MESSAGES.DETAIL.VEHICLE_MISSING);
    }
    await this.interestsRepository.add(leadId, name, dto, this.recordsService.stamp);
    return this.list(leadId);
  }

  async update(id: string, dto: UpdateInterestDto) {
    const row = await this.row(id);
    await this.assertInquiry(dto.inquiryId, row.leadId);
    const endReason = dto.endReason === undefined ? row.endReason : dto.endReason;
    if ((dto.status ?? row.status) === 'not_interested' && !endReason) {
      throw invalid(MESSAGES.DETAIL.INTEREST_REASON);
    }
    await this.interestsRepository.update(row, dto, this.recordsService.stamp);
    return this.list(row.leadId);
  }

  async addDrive(interestId: string, dto: CreateDriveDto) {
    const { stamp } = this.recordsService;
    return this.saveDrive(await this.row(interestId), null, {
      employeeId: stamp.createdBy,
      ...dto,
    });
  }

  async updateDrive(id: string, dto: UpdateDriveDto) {
    const drive = await this.interestsRepository.findDrive(id);
    if (!drive) {
      throw new AppException(ERROR_CODE.NOT_FOUND);
    }
    return this.saveDrive(await this.row(drive.vehicleInterestId), drive, dto);
  }

  /** A linked appointment gives the time of the drive. */
  private async saveDrive(interest: InterestRow, drive: DriveRow | null, dto: DriveChange) {
    const change = { ...dto };
    if (dto.appointmentId) {
      const { appointmentId } = dto;
      const appointment = await this.interestsRepository.findAppointment(
        appointmentId,
        interest.leadId,
      );
      if (!appointment) {
        throw invalid(MESSAGES.DETAIL.RECORD_MISSING);
      }
      change.scheduledAt = appointment.startsAt;
    }
    await this.recordsService.assertMembers([dto.employeeId]);
    const { status, scheduledAt, startedAt, completedAt } = change;
    assertDrive({
      status: status ?? drive?.status ?? 'booked',
      scheduledAt: scheduledAt === undefined ? (drive?.scheduledAt ?? null) : scheduledAt,
      startedAt: startedAt === undefined ? (drive?.startedAt ?? null) : startedAt,
      completedAt: completedAt === undefined ? (drive?.completedAt ?? null) : completedAt,
    });
    const { stamp } = this.recordsService;
    await this.interestsRepository.saveDrive(interest, drive, change, stamp);
    return this.list(interest.leadId);
  }

  private async row(id: string): Promise<InterestRow> {
    const row = await this.interestsRepository.find(id);
    if (!row) {
      throw new AppException(ERROR_CODE.NOT_FOUND);
    }
    await this.recordsService.lead(row.leadId);
    return row;
  }

  private async assertInquiry(id: string | null | undefined, leadId: string): Promise<void> {
    if (id && !(await this.interestsRepository.hasInquiry(id, leadId))) {
      throw invalid(MESSAGES.DETAIL.RECORD_MISSING);
    }
  }

  private async lookups(leadId: string, rows: InterestRow[]): Promise<InterestLookups> {
    const ids = rows.flatMap(recordIdsOf);
    const people = rows.flatMap(({ createdBy, testDrives }) => [
      createdBy,
      ...testDrives.map(({ employeeId }) => employeeId),
    ]);
    const [inventory, files, notes, activityRecords, nameOf, tradeIn] = await Promise.all([
      this.inventoryService.itemsOf(rows.flatMap(({ inventoryVehicleId: id }) => id ?? [])),
      this.attachmentsService.filesOf(ids),
      this.notesService.notesOf(ids),
      this.interestsRepository.activityRecords(ids),
      this.recordsService.nameOf(people),
      this.tradeOf(leadId),
    ]);
    const noteCounts = new Map([...notes].map(([id, items]) => [id, items.length]));
    return { inventory, files, noteCounts, activityRecords, nameOf, tradeIn };
  }

  private async tradeOf(leadId: string): Promise<InterestTrade | null> {
    const rows = await this.appraisalsService.rowsOf(leadId);
    const trade = rows.find(({ typeCode }) => typeCode === 'trade');
    return trade
      ? {
          appraisalId: trade.id,
          reference: trade.reference,
          name: [trade.year, trade.make, trade.model].filter(Boolean).join(' '),
          statusCode: trade.statusCode,
        }
      : null;
  }
}
