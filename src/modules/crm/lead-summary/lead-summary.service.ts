import { Injectable } from '@nestjs/common';
import { ERROR_CODE } from '@common/constants';
import { AppException } from '@common/utils/app.exception';
import { LeadRecordsService } from '../lead-records/lead-records.service';
import { NotesService } from '../notes/notes.service';
import { RecordsService } from '../records/records.service';
import { AppointmentsService } from '../schedule/appointments.service';
import { UNRESOLVED } from '../schedule/schedule.constants';
import { TasksService } from '../schedule/tasks.service';
import { WorksheetsService } from '../worksheets/worksheets.service';
import { LeadSummaryRepository } from './lead-summary.repository';
import type { Engagement, SummaryRow } from './lead-summary.types';

@Injectable()
export class LeadSummaryService {
  constructor(
    private readonly leadSummaryRepository: LeadSummaryRepository,
    private readonly recordsService: RecordsService,
    private readonly tasksService: TasksService,
    private readonly appointmentsService: AppointmentsService,
    private readonly notesService: NotesService,
    private readonly leadRecordsService: LeadRecordsService,
    private readonly worksheetsService: WorksheetsService,
  ) {}

  async get(leadId: string) {
    await this.recordsService.lead(leadId);
    const row = await this.leadSummaryRepository.find(leadId);
    if (!row) {
      throw new AppException(ERROR_CODE.NOT_FOUND);
    }
    const [{ groups }, appointments, notes, requested, versions, attempts] = await Promise.all([
      this.tasksService.list({ view: 'mine', leadId }),
      this.appointmentsService.listOf(leadId),
      this.notesService.list(leadId, {}),
      this.leadRecordsService.items(leadId),
      this.worksheetsService.versionsOf(
        leadId,
        row.vehicles.map(({ id }) => id),
      ),
      this.leadSummaryRepository.countAttempts(leadId),
    ]);
    const { statusCode, isFlagged, conversationState } = row;
    return {
      statusCode,
      isFlagged,
      conversationState,
      engagement: this.engagementOf(row, attempts),
      nextTask: [...groups.overdue, ...groups.today, ...groups.upcoming][0] ?? null,
      // The list is the latest first
      nextAppointment:
        appointments.filter(({ status }) => UNRESOLVED.includes(status)).at(-1) ?? null,
      pinnedNote: notes.find(({ isPinned }) => isPinned) ?? null,
      tabCounts: { ...row._count, notes: notes.length },
      requestedItems: { fulfilled: requested.fulfilled, total: requested.total },
      milestones: this.milestonesOf(row),
      latestQuotes: row.vehicles.map(({ id, name, isPrimary }) => ({
        vehicleInterestId: id,
        name,
        isPrimary,
        version: versions.find(({ vehicleInterestId }) => vehicleInterestId === id) ?? null,
      })),
    };
  }

  private engagementOf({ lastContactAt }: SummaryRow, attempts: number): Engagement {
    if (lastContactAt) {
      return 'engaged';
    }
    return attempts ? 'attempted' : 'no_contact';
  }

  private milestonesOf(row: SummaryRow) {
    const { createdAt, firstContactAt, firstBookingAt, firstVisitAt } = row;
    const { firstDriveAt, firstQuoteAt, soldAt } = row;
    const first = { createdAt, firstContactAt, firstBookingAt, firstVisitAt };
    return { ...first, firstDriveAt, firstQuoteAt, soldAt };
  }
}
