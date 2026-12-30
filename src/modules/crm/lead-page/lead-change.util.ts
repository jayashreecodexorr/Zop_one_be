import { LeadLogType, type LeadEvent, type LeadStatus, type Prisma } from '@prisma/client';
import { isAhead } from '../journey/journey.util';
import type { StepRow } from '../journey/journey.types';
import { CLOSED_STATUSES } from './lead-page.constants';
import { MILESTONES } from '../records/records.constants';
import type { Milestone } from '../records/records.types';
import type { BookedTime, LeadChangeSet, LeadState, NextActionInput } from './lead-page.types';

const CLOSED = new Set<string>(CLOSED_STATUSES);

/** Collects the changes of one request and their log entries, saved together in one transaction. */
export class LeadChanges {
  readonly set: LeadChangeSet = { data: {}, logs: [], extra: [] };
  private status: LeadStatus;
  private stage: string;
  constructor(
    private readonly lead: LeadState,
    /** The journey of the dealership, in order. */
    readonly steps: readonly StepRow[],
  ) {
    this.status = lead.statusCode;
    this.stage = lead.journeyStage;
  }

  /** The status with the changes so far. */
  get currentStatus(): LeadStatus {
    return this.status;
  }

  update(data: Prisma.LeadUncheckedUpdateManyInput): void {
    Object.assign(this.set.data, data);
  }

  /** Closing sets closed_at (and keeps the reason); reopening clears both. */
  setStatus(status: LeadStatus, reason: string | null = null): void {
    if (status === this.status) {
      return;
    }
    this.set.logs.push({ type: LeadLogType.status, fromStatus: this.status, status });
    this.status = status;
    const closing = CLOSED.has(status);
    this.update({
      statusCode: status,
      closedAt: closing ? new Date() : null,
      statusReason: closing ? reason : null,
    });
  }

  /** The work of a step happened: keeps its first time, and moves the journey forward only. */
  advance(stage: Milestone): void {
    const column = MILESTONES[stage];
    if (!this.lead[column]) {
      this.update({ [column]: new Date() });
    }
    if (isAhead(this.steps, stage, this.stage)) {
      this.reach(stage);
    }
  }

  /** Logs a step that is done; the lead moves to it when it is ahead. */
  reach(stage: string): void {
    if (isAhead(this.steps, stage, this.stage)) {
      this.stage = stage;
      this.update({ journeyStage: stage, stageChangedAt: new Date() });
    }
    this.set.logs.push({ type: LeadLogType.journey, stage });
  }

  event(event: LeadEvent, detail: string | null = null): void {
    this.set.logs.push({ type: LeadLogType.event, event, detail });
  }

  assigned(assigneeIds: string[]): void {
    this.set.logs.push({ type: LeadLogType.assigned, assigneeIds });
  }

  notePinned(): void {
    this.set.logs.push({ type: LeadLogType.note_pinned });
  }

  /** Saved as a task; the lead row then shows its earliest open task. isAuto: added by the CRM. */
  nextAction(next: NextActionInput | null, isAuto = false): void {
    this.set.nextStep = next && { ...next, isAuto };
  }

  /** Books or moves the current appointment, or gives it a status; the lead row follows it. */
  appointment(change: BookedTime | string): void {
    this.set.appointment = change;
  }

  /** Other rows of the lead, written in the same transaction. */
  also(write: LeadChangeSet['extra'][number]): void {
    this.set.extra.push(write);
  }
}
