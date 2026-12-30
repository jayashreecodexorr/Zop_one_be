import { MILESTONES } from '../records/records.constants';
import type { Milestone } from '../records/records.types';
import { BUILT_IN_STEPS, KEPT_APPOINTMENTS, POSITION_GAP } from './journey.constants';
import type { JourneyFacts, JourneyItem, StepRow, StepState } from './journey.types';

const BUILT_IN = new Set<string>(BUILT_IN_STEPS.map(({ code }) => code));

export const isManualStep = (code: string): boolean => !BUILT_IN.has(code);

/** The steps every new dealership starts with. */
export const defaultSteps = (): StepRow[] =>
  BUILT_IN_STEPS.map((step, index) => ({ ...step, position: (index + 1) * POSITION_GAP }));

const indexOf = (steps: readonly StepRow[], code: string): number =>
  steps.findIndex((step) => step.code === code);

/** The steps come in their order. */
export const isAhead = (steps: readonly StepRow[], code: string, stage: string): boolean =>
  indexOf(steps, code) > indexOf(steps, stage);

const isMilestone = (code: string): code is Milestone => code in MILESTONES;

/** Only work that is saved ticks a step, never the stage the lead is in. */
const isDone = (lead: JourneyFacts, code: string): boolean => {
  // A customer who drove was here, and a visit counts as its own appointment when none was booked
  const hasVisited = lead.firstVisitAt !== null || lead.firstDriveAt !== null;
  if (code === 'appointment') {
    return hasVisited || lead.appointments.some(({ status }) => KEPT_APPOINTMENTS.includes(status));
  }
  if (code === 'visit') {
    return hasVisited;
  }
  if (isMilestone(code)) {
    return lead[MILESTONES[code]] !== null;
  }
  return code === 'created' || lead.tickedSteps.includes(code);
};

/**
 * Every step of the dealership with its state on this lead. An appointment that was cancelled while
 * the lead waits for it can be booked again, so it is pending and not skipped.
 */
export const journeyOf = (lead: JourneyFacts, steps: readonly StepRow[]): JourneyItem[] => {
  const done = steps.map(({ code }) => isDone(lead, code));
  const reached = Math.max(done.lastIndexOf(true), indexOf(steps, lead.journeyStage));
  const stateOf = (code: string, index: number): StepState => {
    if (done[index]) {
      return 'done';
    }
    const isPast = index < reached || (index === reached && code !== 'appointment');
    return isPast ? 'skipped' : 'pending';
  };
  return steps.map(({ code, label }, index) => ({
    code,
    label,
    state: stateOf(code, index),
    isManual: isManualStep(code),
  }));
};

/** The last step that is done, where a lead goes back to when its hand-ticked step is undone. */
export const lastDoneStep = (lead: JourneyFacts, steps: readonly StepRow[]): string =>
  steps.findLast(({ code }) => isDone(lead, code))?.code ?? 'created';
