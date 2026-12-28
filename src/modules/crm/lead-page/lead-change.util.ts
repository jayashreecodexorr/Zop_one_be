import {
  LeadLogType,
  type JourneyStage,
  type LeadEvent,
  type LeadStatus,
  type Prisma,
} from '@prisma/client';
import { CLOSED_STATUSES, STAGE_ORDER } from './lead-page.constants';
import type { LeadChangeSet, LeadState, NextActionInput } from './lead-page.types';

const CLOSED = new Set<string>(CLOSED_STATUSES);

/** Collects the changes of one request and their log entries, saved together in one transaction. */
export class LeadChanges {
  readonly set: LeadChangeSet = { data: {}, logs: [], extra: [] };
  private status: LeadStatus;
  private stage: JourneyStage;
  constructor(lead: LeadState) {
    this.status = lead.statusCode;
    this.stage = lead.journeyStage;
  }

  /** The status with the changes so far. */
  get currentStatus(): LeadStatus {
    return this.status;
  }

  get isEmpty(): boolean {
    const { data, logs, extra } = this.set;
    return !Object.keys(data).length && !logs.length && !extra.length;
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

  /** Moves the journey forward only; an earlier stage is ignored. */
  advance(stage: JourneyStage): void {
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

  /** forAppointment: the call that confirms the booked appointment. */
  nextAction(next: NextActionInput | null, forAppointment = false): void {
    this.update({
      isNextActionForAppointment: !!next && forAppointment,
      nextActionType: next?.type ?? null,
      nextActionTitle: next?.title ?? null,
      nextActionDueAt: next?.dueAt ?? null,
    });
  }

  clearAppointment(): void {
    this.update({ appointmentAt: null, appointmentPurpose: null, isAppointmentConfirmed: false });
  }

  /** Other rows of the lead, written in the same transaction. */
  also(write: LeadChangeSet['extra'][number]): void {
    this.set.extra.push(write);
  }
}
