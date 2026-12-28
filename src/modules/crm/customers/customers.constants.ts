export const CUSTOMERS_API = {
  TAG: 'CRM: customers',
  ROUTE: 'customers',
  BY_ID: ':id',
  ID: 'id',
  SUMMARY: {
    LIST: 'Customers with a lead in your locations. filter: all, open_lead, no_open_lead, new_this_month; sort: last_activity (default), name, since. counts per filter',
    DETAIL: 'One customer and their leads in your locations, newest first',
  },
} as const;

/** Statuses of a lead that is still being worked; sold, lost and junk close it. */
export const OPEN_LEAD_STATUSES = ['open', 'working', 'nurture'] as const;

/** The quick filters of the list; new_this_month is by created date, in APP_TIME_ZONE. */
export const CUSTOMER_FILTERS = ['all', 'open_lead', 'no_open_lead', 'new_this_month'] as const;

/** last_activity and since are newest first; name is A to Z. */
export const CUSTOMER_SORTS = ['last_activity', 'name', 'since'] as const;
