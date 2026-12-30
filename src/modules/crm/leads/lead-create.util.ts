import type { Prisma } from '@prisma/client';
import { toPhoneKey } from '@common/utils/phone.util';
import { firstLog } from './lead-start.util';
import type { CreateLeadDto, NewLead } from './leads.types';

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

const extraFieldsOf = (dto: CreateLeadDto) => ({
  leadType: dto.leadType,
  subsourceId: dto.subsourceId,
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

const pinnedNoteOf = ({ note }: CreateLeadDto, actorId: string) =>
  note
    ? { notes: { create: { authorId: actorId, createdBy: actorId, body: note, isPinned: true } } }
    : {};

/** The lead with its vehicles, trade-in, pinned note and first log entries. */
export const newLeadData = (
  { dto, storeId, vehicles, actorId }: NewLead,
  dealerId: string,
  customerId: string,
  now = new Date(),
): Prisma.LeadUncheckedCreateInput => ({
  dealerId,
  storeId,
  customerId,
  ownerId: dto.ownerId ?? actorId,
  bdcIds: dto.bdcIds,
  statusCode: dto.statusCode,
  ...extraFieldsOf(dto),
  createdBy: actorId,
  sourceId: dto.sourceId,
  campaignId: dto.campaignId,
  purchaseType: dto.purchaseType,
  ...dto.profile,
  vehicles: {
    create: vehicles.map((vehicle) => ({ ...vehicle, createdBy: actorId, updatedBy: actorId })),
  },
  inquiries: {
    create: {
      dealerId,
      storeId,
      receivedAt: now,
      sourceId: dto.sourceId,
      campaignId: dto.campaignId,
      message: dto.originalMessage,
      createdBy: actorId,
    },
  },
  ...(dto.tradeIn ? { tradeIn: { create: dto.tradeIn } } : {}),
  ...pinnedNoteOf(dto, actorId),
  logs: { create: firstLog(dto, actorId, now) },
});
