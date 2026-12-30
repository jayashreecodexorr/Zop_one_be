import { LIMITS } from '@common/constants';
import { fullName } from '../customers/customers.util';
import { appointmentOf, nextActionOf, toUserSummary } from '../leads/leads.util';
import type { StepRow } from '../journey/journey.types';
import { isManualStep } from '../journey/journey.util';
import { CARD_RANK, SHARED_COLUMN } from './opportunities.constants';
import type {
  CardRow,
  LostOpportunity,
  LostRow,
  OpportunityCard,
  StageCount,
  StageGroup,
} from './opportunities.types';

const columnOf = (step: string): string =>
  step === SHARED_COLUMN.STEP ? SHARED_COLUMN.WITH : step;

export const toCard = (
  { customer, owner, vehicles, ...lead }: CardRow,
  now: Date,
): OpportunityCard => ({
  leadId: lead.id,
  name: fullName(customer),
  vehicle: vehicles[0]?.name ?? '',
  moreVehicles: Math.max(vehicles.length - 1, 0),
  sourceId: lead.sourceId,
  stage: columnOf(lead.journeyStage),
  owner: owner ? toUserSummary(owner) : null,
  daysInStage: Math.floor((now.getTime() - lead.stageChangedAt.getTime()) / LIMITS.DAY_MS),
  isHot: lead.isFlagged,
  nextAction: nextActionOf(lead, now),
  appointment: appointmentOf(lead),
  quoteTotal: null,
});

/** Appointments by time, then overdue or missing next steps, hot leads, the longest in stage. */
const rankOf = ({ appointment, nextAction, isHot }: OpportunityCard): number => {
  if (appointment) {
    return CARD_RANK.APPOINTMENT;
  }
  if (!nextAction || nextAction.isOverdue) {
    return CARD_RANK.NO_NEXT_STEP;
  }
  return isHot ? CARD_RANK.HOT : CARD_RANK.OTHER;
};

export const sortCards = (cards: OpportunityCard[]): OpportunityCard[] =>
  cards.sort(
    (a, b) =>
      rankOf(a) - rankOf(b) ||
      (a.appointment && b.appointment
        ? a.appointment.startsAt.getTime() - b.appointment.startsAt.getTime()
        : b.daysInStage - a.daysInStage) ||
      a.leadId.localeCompare(b.leadId),
  );

/** The steps of the dealership as columns, in order, each with the names of the steps it shows. */
export const toStageCounts = (steps: readonly StepRow[], groups: StageGroup[]): StageCount[] =>
  steps
    .filter(({ code }) => code !== 'sold' && columnOf(code) === code)
    .map(({ code }) => ({
      stage: code,
      label: steps
        .filter((step) => columnOf(step.code) === code)
        .map(({ label }) => label)
        .join(' / '),
      isManual: isManualStep(code),
      count: groups
        .filter(({ journeyStage }) => columnOf(journeyStage) === code)
        .reduce((sum, group) => sum + group._count._all, 0),
    }));

export const toLost = ({ customer, owner, vehicles, ...lead }: LostRow): LostOpportunity => ({
  leadId: lead.id,
  name: fullName(customer),
  vehicle: vehicles[0]?.name ?? '',
  statusCode: lead.statusCode,
  reason: lead.statusReason,
  lostAt: lead.closedAt ?? lead.updatedAt,
  owner: owner ? toUserSummary(owner) : null,
});
