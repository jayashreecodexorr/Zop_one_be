import { LeadLogType, type Prisma } from '@prisma/client';
import type { CreateLeadDto } from './leads.types';

/** The first line of the history of a lead: created with this status. */
export const firstLog = (
  { statusCode }: CreateLeadDto,
  actorId: string,
  now: Date,
): Prisma.LeadLogUncheckedCreateWithoutLeadInput => ({
  type: LeadLogType.status,
  fromStatus: null,
  status: statusCode,
  actorId,
  createdAt: now,
});
