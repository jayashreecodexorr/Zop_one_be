import { LeadLogType, LeadStatus, type Prisma } from '@prisma/client';
import { toPhoneKey } from '@common/utils/phone.util';
import type { CreateLeadDto, NewLead } from './leads.types';

/** A new customer from the name, phone and email of the form. */
export const newCustomerData = (
  { firstName, lastName, phone, email }: CreateLeadDto,
  dealerId: string,
): Prisma.CustomerUncheckedCreateInput => ({
  dealerId,
  firstName,
  lastName,
  phone: phone || null,
  phoneKey: phone ? toPhoneKey(phone) : null,
  email: email || null,
});

/** The lead with its vehicles, trade-in, pinned note and first log entry. */
export const newLeadData = (
  { dto, storeId, vehicles, actorId }: NewLead,
  dealerId: string,
  customerId: string,
): Prisma.LeadUncheckedCreateInput => ({
  dealerId,
  storeId,
  customerId,
  ownerId: dto.ownerId,
  bdcAgentId: dto.bdcAgentId,
  createdBy: actorId,
  source: dto.source,
  campaign: dto.campaign,
  purchaseType: dto.purchaseType,
  journeyStage: dto.journeyStage,
  ...dto.profile,
  vehicles: { create: vehicles },
  ...(dto.tradeIn ? { tradeIn: { create: dto.tradeIn } } : {}),
  ...(dto.note ? { notes: { create: { authorId: actorId, body: dto.note, isPinned: true } } } : {}),
  logs: {
    create: { actorId, type: LeadLogType.status, fromStatus: null, status: LeadStatus.open },
  },
});
