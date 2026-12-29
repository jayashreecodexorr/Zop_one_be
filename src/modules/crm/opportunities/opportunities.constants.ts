import type { BoardStage, OpenStage } from './opportunities.types';

export const OPPORTUNITIES_API = {
  TAG: 'CRM: opportunities',
  ROUTE: 'opportunities',
  LOST: 'lost',
  SUMMARY: {
    BOARD: 'Open leads of your locations as board columns; view=all needs leads.viewAll',
    LOST: 'Lost and junk leads of your locations, the latest first',
  },
} as const;

export const OPPORTUNITY_VIEWS = ['mine', 'all'] as const;
/** Columns of the board, left to right. Visit and test drive share one; sold has none. */
export const BOARD_STAGES = ['new', 'contacted', 'appointment', 'visit', 'numbers'] as const;
export const LOST_STATUSES = ['lost', 'junk', 'junk_lead', 'bought_elsewhere'] as const;

export const OPPORTUNITY_LIMITS = {
  VEHICLE_MAX: 80,
  MIN_DAYS_MAX: 365,
  /** Cards of one board; the column counts are always complete. */
  CARDS_MAX: 1000,
  LOST_MAX: 500,
} as const;

/** Journey stage → board column. */
export const COLUMN_OF: Readonly<Record<OpenStage, BoardStage>> = {
  created: 'new',
  contacted: 'contacted',
  appointment: 'appointment',
  visit: 'visit',
  test_drive: 'visit',
  numbers: 'numbers',
};

/** Order of the cards in a column, before time in stage. */
export const CARD_RANK = { APPOINTMENT: 0, NO_NEXT_STEP: 1, HOT: 2, OTHER: 3 } as const;
