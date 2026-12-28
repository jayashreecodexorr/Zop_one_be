import type { Prisma } from '@prisma/client';
import type { LeadChanges } from './lead-change.util';
import { editNote, editTradeIn, editVehicles } from './lead-edit-rows.util';
import { FIELD_LABELS } from './lead-page.constants';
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
  const differs = <K extends 'storeId' | 'source' | 'campaign' | 'purchaseType'>(key: K) =>
    dto[key] !== undefined && dto[key] !== lead[key];
  const profile =
    dto.profile && PROFILE_KEYS.some((key) => dto.profile?.[key] !== lead[key]) ? dto.profile : {};
  return {
    ...(differs('storeId') ? { storeId: dto.storeId } : {}),
    ...(differs('source') ? { source: dto.source } : {}),
    ...(differs('campaign') ? { campaign: dto.campaign } : {}),
    ...(differs('purchaseType') ? { purchaseType: dto.purchaseType } : {}),
    ...profile,
  };
};

/** Field names for the log text; the profile columns count as one. */
const labelsOf = (data: Prisma.LeadUncheckedUpdateManyInput): string[] => [
  ...new Set(Object.keys(data).map((key) => FIELD_LABELS[key] ?? FIELD_LABELS.profile ?? key)),
];

const editPeople = (lead: LeadState, dto: UpdateLeadDto, changes: LeadChanges): void => {
  const ownerId = dto.ownerId === undefined ? lead.ownerId : dto.ownerId;
  const bdcAgentId = dto.bdcAgentId === undefined ? lead.bdcAgentId : dto.bdcAgentId;
  if (ownerId !== lead.ownerId || bdcAgentId !== lead.bdcAgentId) {
    changes.update({ ownerId, bdcAgentId });
    changes.assigned(ownerId, bdcAgentId);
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
  changes.update(data);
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
