import type { Prisma } from '@prisma/client';
import { MILESTONE_SELECT } from '../leads/leads.types';

export const SUMMARY_SELECT = {
  createdAt: true,
  statusCode: true,
  isFlagged: true,
  conversationState: true,
  lastContactAt: true,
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

/** A reply or a connected call engages; anything sent without one is an attempt. */
export type Engagement = 'no_contact' | 'attempted' | 'engaged';
