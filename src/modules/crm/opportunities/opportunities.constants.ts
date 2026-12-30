export const OPPORTUNITIES_API = {
  TAG: 'CRM: opportunities',
  ROUTE: 'opportunities',
  LOST: 'lost',
  SUMMARY: {
    BOARD: 'Open leads of your locations as board columns; view=all needs leads.viewAll',
    LOST: 'Leads closed as Bought Elsewhere or Junk Lead, of your locations, the latest first',
  },
} as const;

export const OPPORTUNITY_VIEWS = ['mine', 'all'] as const;
/** Visit and test drive share a column of the board. */
export const SHARED_COLUMN = { STEP: 'test_drive', WITH: 'visit' } as const;
export const LOST_STATUSES = ['junk_lead', 'bought_elsewhere'] as const;

export const OPPORTUNITY_LIMITS = {
  VEHICLE_MAX: 80,
  MIN_DAYS_MAX: 365,
  /** Cards of one board; the column counts are always complete. */
  CARDS_MAX: 1000,
  LOST_MAX: 500,
} as const;

/** Order of the cards in a column, before time in stage. */
export const CARD_RANK = { APPOINTMENT: 0, NO_NEXT_STEP: 1, HOT: 2, OTHER: 3 } as const;
