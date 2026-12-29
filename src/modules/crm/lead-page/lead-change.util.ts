import {
  LeadLogType,
  type JourneyStage,
  type LeadEvent,
  type LeadStatus,
  type Prisma,
} from '@prisma/client';
import { CLOSED_STATUSES, STAGE_ORDER } from './lead-page.constants';
import { MILESTONES } from '../records/records.constants';
import type { Milestone } from '../records/records.types';
import type { BookedTime, LeadChangeSet, LeadState, NextActionInput } from './lead-page.types';

const CLOSED = new Set<string>(CLOSED_STATUSES);

/** Collects the changes of one request and their log entries, saved together in one transaction. */
export class LeadChanges {
  readonly set: LeadChangeSet = { data: {}, logs: [], extra: [] };
  private status: LeadStatus;
  private stage: JourneyStage;
  constructor(private readonly lead: LeadState) {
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

  /** Moves the journey forward only, and keeps the first time the stage was reached. */
  advance(stage: Milestone): void {
    const column = MILESTONES[stage];
    if (!this.lead[column]) {
      this.update({ [column]: new Date() });
    }
    if (STAGE_ORDER.indexOf(stage) > STAGE_ORDER.indexOf(this.stage)) {
      this.moveTo(stage);
    }
  }

  /** Any stage, forward or back (an edit). */
  moveTo(stage: JourneyStage): void {
    if (stage === this.stage) {
      return;
    }
    this.stage = stage;
    this.update({ journeyStage: stage, stageChangedAt: new Date() });
    this.set.logs.push({ type: LeadLogType.journey, stage });
  }

  event(event: LeadEvent, detail: string | null = null): void {
    this.set.logs.push({ type: LeadLogType.event, event, detail });
  }

  assigned(ownerId: string | null, bdcAgentId: string | null): void {
    const assigneeIds = [ownerId, bdcAgentId].filter((id): id is string => id !== null);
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
