import { LeadLogType, type JourneyStage } from '@prisma/client';
import { ERROR_CODE, MESSAGES } from '@common/constants';
import type { TenantTx } from '@common/types/repository.types';
import { AppException } from '@common/utils/app.exception';
import { JOURNEY_STAGES } from '../leads/leads.constants';
import { MILESTONES } from './records.constants';
import type { ActivityDraft, Milestone } from './records.types';

export const invalid = (detail: string): AppException =>
  new AppException(ERROR_CODE.VALIDATION_FAILED, detail);
export const refuse = (detail: string): AppException =>
  new AppException(ERROR_CODE.INVALID_STATE, detail);

/** An update that names the row_version it read changed nothing when someone else saved first. */
export const assertSaved = (count: number): void => {
  if (!count) {
    throw refuse(MESSAGES.DETAIL.RECORD_CHANGED);
  }
};

export const logActivity = (tx: TenantTx, draft: ActivityDraft): Promise<unknown> =>
  tx.activity.create({ data: { ...draft, occurredAt: new Date() } });

const stageIndex = (stage: JourneyStage): number => JOURNEY_STAGES.indexOf(stage);

/** Keeps the first time of a milestone and moves the journey forward to it; never back. */
export const reachMilestone = async (
  tx: TenantTx,
  leadId: string,
  milestone: Milestone,
  actorId: string | null,
): Promise<void> => {
  const lead = await tx.lead.findFirst({ where: { id: leadId } });
  if (!lead) {
    return;
  }
  const column = MILESTONES[milestone];
  const isAhead = stageIndex(milestone) > stageIndex(lead.journeyStage);
  if (lead[column] && !isAhead) {
    return;
  }
  const now = new Date();
  await tx.lead.updateMany({
    where: { id: leadId },
    data: {
      ...(lead[column] ? {} : { [column]: now }),
      ...(isAhead ? { journeyStage: milestone, stageChangedAt: now } : {}),
    },
  });
  if (isAhead) {
    await tx.leadLog.create({
      data: { leadId, actorId, type: LeadLogType.journey, stage: milestone },
    });
  }
};
