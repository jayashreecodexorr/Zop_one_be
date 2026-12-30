import { MESSAGES } from '@common/constants';
import { isManualStep, lastDoneStep } from '../journey/journey.util';
import { invalid, refuse } from '../records/records.util';
import type { LeadChanges } from './lead-change.util';
import type { LeadState, StepDto } from './lead-page.types';

/** Ticks a step the dealership added, or takes the tick away; the CRM ticks its own by the work. */
export const setStep = (lead: LeadState, { code, isDone }: StepDto, changes: LeadChanges): void => {
  const step = changes.steps.find((item) => item.code === code);
  if (!step) {
    throw invalid(MESSAGES.DETAIL.STEP_UNKNOWN);
  }
  if (!isManualStep(code)) {
    throw refuse(MESSAGES.DETAIL.STEP_BY_WORK);
  }
  if (lead.tickedSteps.includes(code) === isDone) {
    return;
  }
  const others = lead.tickedSteps.filter((ticked) => ticked !== code);
  changes.update({ tickedSteps: isDone ? [...others, code] : others });
  if (isDone) {
    changes.reach(code);
    return;
  }
  changes.event('edited', `${step.label} is not done`);
  if (lead.journeyStage === code) {
    const stage = lastDoneStep({ ...lead, tickedSteps: others }, changes.steps);
    changes.update({ journeyStage: stage, stageChangedAt: new Date() });
  }
};
