import type { Prisma } from '@prisma/client';
import { MILESTONE_SELECT } from '../journey/journey.constants';

export const SUMMARY_SELECT = {
  createdAt: true,
  statusCode: true,
  isFlagged: true,
  conversationState: true,
  lastContactAt: true,
  lastActivityAt: true,
  ...MILESTONE_SELECT,
  vehicles: {
    select: { id: true, name: true, isPrimary: true },
    orderBy: [{ isPrimary: 'desc' }, { createdAt: 'asc' }],
  },
  _count: {
    select: {
      inquiries: true,
      appraisals: true,
      vehicles: true,
      tasks: { where: { status: { in: ['open', 'in_progress'] } } },
    },
  },
} satisfies Prisma.LeadSelect;

export type SummaryRow = Prisma.LeadGetPayload<{ select: typeof SUMMARY_SELECT }>;
