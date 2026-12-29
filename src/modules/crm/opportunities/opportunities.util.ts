import { LIMITS } from '@common/constants';
import { fullName } from '../customers/customers.util';
import { JUNK_STATUSES } from '../leads/leads.constants';
import { appointmentOf, nextActionOf, toUserSummary } from '../leads/leads.util';
import { BOARD_STAGES, CARD_RANK, COLUMN_OF } from './opportunities.constants';
import type {
  CardRow,
  LostOpportunity,
  LostRow,
  OpenStage,
  OpportunityCard,
  StageCount,
  StageGroup,
} from './opportunities.types';

export const toCard = (
  { customer, owner, vehicles, ...lead }: CardRow,
  now: Date,
): OpportunityCard => ({
  leadId: lead.id,
  name: fullName(customer),
  vehicle: vehicles[0]?.name ?? '',
  moreVehicles: Math.max(vehicles.length - 1, 0),
  source: lead.source,
  stage: COLUMN_OF[lead.journeyStage as OpenStage],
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

export const toStageCounts = (groups: StageGroup[]): StageCount[] =>
  BOARD_STAGES.map((stage) => ({
    stage,
    count: groups
      .filter(({ journeyStage }) => journeyStage !== 'sold' && COLUMN_OF[journeyStage] === stage)
      .reduce((sum, group) => sum + group._count._all, 0),
  }));

const JUNK: readonly string[] = JUNK_STATUSES;

export const toLost = ({ customer, owner, vehicles, ...lead }: LostRow): LostOpportunity => ({
  leadId: lead.id,
  name: fullName(customer),
  vehicle: vehicles[0]?.name ?? '',
  statusCode: JUNK.includes(lead.statusCode) ? 'junk' : 'lost',
  reason: lead.statusReason,
  lostAt: lead.closedAt ?? lead.updatedAt,
  owner: owner ? toUserSummary(owner) : null,
});
