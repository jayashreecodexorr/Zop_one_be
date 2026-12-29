import type { Prisma } from '@prisma/client';
import type { LeadChanges } from './lead-change.util';
import { MESSAGES } from '@common/constants';
import { openTradeAppraisal } from '../appraisals/trade-appraisal.util';
import { bdcOf } from '../leads/lead-create.util';
import { invalid } from '../records/records.util';
import { editNote, editTradeIn } from './lead-edit-rows.util';
import { editVehicles } from './lead-edit-vehicles.util';
import { FIELD_LABELS, PLAIN_KEYS } from './lead-page.constants';
import {
  PROFILE_SELECT,
  type EditContext,
  type LeadState,
  type UpdateLeadDto,
} from './lead-page.types';

const PROFILE_KEYS = Object.keys(PROFILE_SELECT) as (keyof typeof PROFILE_SELECT)[];

/** Plain fields that differ from the lead; a field not sent stays. */
const changedFields = (
  lead: LeadState,
  dto: UpdateLeadDto,
): Prisma.LeadUncheckedUpdateManyInput => {
  const fields = PLAIN_KEYS.filter(
    (key) => dto[key] !== undefined && JSON.stringify(dto[key]) !== JSON.stringify(lead[key]),
  );
  const profile =
    dto.profile && PROFILE_KEYS.some((key) => dto.profile?.[key] !== lead[key]) ? dto.profile : {};
  return { ...Object.fromEntries(fields.map((key) => [key, dto[key]])), ...profile };
};

/** A payment goal needs its period; an older lead without one is asked when either changes. */
const assertPaymentGoal = (lead: LeadState, data: Prisma.LeadUncheckedUpdateManyInput): void => {
  const { paymentGoal, paymentFrequency } = { ...lead, ...data };
  const isTouched = data.paymentGoal !== undefined || data.paymentFrequency !== undefined;
  if (isTouched && paymentGoal !== null && !paymentFrequency) {
    throw invalid(MESSAGES.DETAIL.PAYMENT_FREQUENCY);
  }
};

/** Field names for the log text; the profile columns count as one. */
const labelsOf = (data: Prisma.LeadUncheckedUpdateManyInput): string[] => [
  ...new Set(Object.keys(data).map((key) => FIELD_LABELS[key] ?? FIELD_LABELS.profile ?? key)),
];

const editPeople = (lead: LeadState, dto: UpdateLeadDto, changes: LeadChanges): void => {
  const ownerId = dto.ownerId === undefined ? lead.ownerId : dto.ownerId;
  const isBdcSent = dto.bdcIds !== undefined || dto.bdcAgentId !== undefined;
  const bdc = bdcOf(isBdcSent ? dto : lead);
  if (ownerId !== lead.ownerId || bdc.bdcIds.join() !== lead.bdcIds.join()) {
    changes.update({ ownerId, ...bdc });
    changes.assigned(ownerId, bdc.bdcAgentId);
  }
};

/** The edit part of PATCH /leads/:id: one log entry per kind of change, and "Changed …" for the plain fields. */
export const editLead = (
  lead: LeadState,
  dto: UpdateLeadDto,
  context: EditContext,
  changes: LeadChanges,
): void => {
  const data = changedFields(lead, dto);
  assertPaymentGoal(lead, data);
  changes.update(data);
  if (data.hasTrade === 'yes') {
    changes.also((tx, leadId, stamp) => openTradeAppraisal(tx, leadId, lead.source, stamp));
  }
  const edited = [
    ...labelsOf(data),
    ...editVehicles(lead, context, changes),
    ...editTradeIn(lead, dto, changes),
  ];
  editPeople(lead, dto, changes);
  editNote(lead, dto.note, context, changes);
  if (dto.journeyStage) {
    changes.moveTo(dto.journeyStage);
  }
  // Sold is Mark as Sold, applied after the work (see workLead)
  if (dto.statusCode && dto.statusCode !== 'sold') {
    changes.setStatus(dto.statusCode, dto.statusReason || null);
  }
  if (dto.isFlagged !== undefined && dto.isFlagged !== lead.isFlagged) {
    changes.update({ isFlagged: dto.isFlagged });
    changes.event(dto.isFlagged ? 'flagged' : 'unflagged');
  }
  if (edited.length) {
    changes.event('edited', `Changed ${edited.join(', ')}`);
  }
};
