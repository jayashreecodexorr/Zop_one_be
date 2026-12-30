import type { Prisma } from '@prisma/client';

/** Every new dealership starts with these; the CRM ticks them, so their codes never change. */
export const BUILT_IN_STEPS = [
  { code: 'created', label: 'Created' },
  { code: 'contacted', label: 'Contacted' },
  { code: 'appointment', label: 'Appt.' },
  { code: 'visit', label: 'Visit' },
  { code: 'test_drive', label: 'Test Drive' },
  { code: 'numbers', label: 'Numbers' },
  { code: 'sold', label: 'Sold' },
] as const;

/** Room between two steps for one that is added later. */
export const POSITION_GAP = 10;

/** The first time each milestone was reached. */
export const MILESTONE_SELECT = {
  firstContactAt: true,
  firstBookingAt: true,
  firstVisitAt: true,
  firstDriveAt: true,
  firstQuoteAt: true,
  soldAt: true,
} satisfies Prisma.LeadSelect;

/** An appointment that is booked or was kept; a cancelled one or a no-show does not count. */
export const KEPT_APPOINTMENTS: readonly string[] = [
  'booked',
  'confirmed',
  'checked_in',
  'completed',
];

/** Everything the steps of a lead are told from, in every query that shows them. */
export const JOURNEY_SELECT = {
  ...MILESTONE_SELECT,
  journeyStage: true,
  tickedSteps: true,
  appointments: { where: { status: { in: [...KEPT_APPOINTMENTS] } }, select: { status: true } },
} satisfies Prisma.LeadSelect;
