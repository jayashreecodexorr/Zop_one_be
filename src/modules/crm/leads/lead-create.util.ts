import { LeadLogType, type Prisma } from '@prisma/client';
import { toPhoneKey } from '@common/utils/phone.util';
import type { BdcPeople, CreateLeadDto, NewLead } from './leads.types';

/** A new customer from the name, phone and email of the form. */
export const newCustomerData = (
  { firstName, lastName, phone, mobile, email }: CreateLeadDto,
  dealerId: string,
): Prisma.CustomerUncheckedCreateInput => ({
  dealerId,
  firstName,
  lastName,
  phone: phone || null,
  phoneKey: phone || mobile ? toPhoneKey(phone || mobile) : null,
  mobile: mobile || null,
  email: email || null,
});

/** The BDC list and its first person, who the lists show. */
export const bdcOf = ({
  bdcIds,
  bdcAgentId = null,
}: Pick<Partial<CreateLeadDto>, 'bdcIds' | 'bdcAgentId'>): BdcPeople => {
  const ids = [...new Set(bdcIds ?? (bdcAgentId ? [bdcAgentId] : []))];
  return { bdcIds: ids, bdcAgentId: ids[0] ?? null };
};

const extraFieldsOf = (dto: CreateLeadDto) => ({
  leadType: dto.leadType,
  subsource: dto.subsource,
  socialLeadId: dto.socialLeadId,
  financeAdvisorId: dto.financeAdvisorId,
  originalMessage: dto.originalMessage,
  paymentFrequency: dto.paymentFrequency,
  maxBiweeklyBudget: dto.maxBiweeklyBudget,
  hasTrade: dto.hasTrade,
  cosignerAvailable: dto.cosignerAvailable,
  storeVisitDate: dto.storeVisitDate,
  beBackAt: dto.beBackAt,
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
  ...bdcOf(dto),
  statusCode: dto.statusCode,
  ...extraFieldsOf(dto),
  createdBy: actorId,
  source: dto.source,
  campaign: dto.campaign,
  purchaseType: dto.purchaseType,
  journeyStage: dto.journeyStage,
  ...dto.profile,
  vehicles: {
    create: vehicles.map((vehicle) => ({ ...vehicle, createdBy: actorId, updatedBy: actorId })),
  },
  inquiries: {
    create: {
      dealerId,
      storeId,
      receivedAt: new Date(),
      source: dto.source,
      campaign: dto.campaign,
      message: dto.originalMessage,
      createdBy: actorId,
    },
  },
  ...(dto.tradeIn ? { tradeIn: { create: dto.tradeIn } } : {}),
  ...(dto.note ? { notes: { create: { authorId: actorId, body: dto.note, isPinned: true } } } : {}),
  logs: {
    create: { actorId, type: LeadLogType.status, fromStatus: null, status: dto.statusCode },
  },
});
