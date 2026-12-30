import type { Prisma } from '@prisma/client';
import type { MILESTONE_SELECT } from './journey.constants';

export const STEP_SELECT = {
  code: true,
  label: true,
  position: true,
} satisfies Prisma.JourneyStepSelect;

/** A step of the journey of the dealership. */
export type StepRow = Prisma.JourneyStepGetPayload<{ select: typeof STEP_SELECT }>;

/** done: the work happened; skipped: the lead is past it without it; pending: not yet. */
export type StepState = 'done' | 'skipped' | 'pending';

/** One step of a lead, as the API sends it. */
export interface JourneyItem {
  code: string;
  label: string;
  state: StepState;
  /** A step the dealership added, ticked by hand; the CRM ticks the others. */
  isManual: boolean;
}

/** What a lead must be read with to know its steps. */
export type JourneyFacts = Prisma.LeadGetPayload<{ select: typeof MILESTONE_SELECT }> & {
  journeyStage: string;
  tickedSteps: string[];
  appointments: { status: string }[];
};

/** The latest appointment of a lead that is over. */
export interface LastAppointment {
  startsAt: Date;
  purpose: string;
  /** completed, no_show or cancelled */
  status: string;
}
