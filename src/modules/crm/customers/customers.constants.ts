export const CUSTOMERS_API = {
  TAG: 'CRM: customers',
  ROUTE: 'customers',
  BY_ID: ':id',
  PREFERENCES: ':id/contact-preferences',
  ID: 'id',
  SUMMARY: {
    LIST: 'Customers with a lead in your locations. filter: all, open_lead, no_open_lead, new_this_month; sort: last_activity (default), name, since. counts per filter',
    UPDATE: 'Change the contact details. Opting out stops marketing on every lead of the customer',
    PREFERENCES: 'Contact preference history per channel, the latest first',
    ADD_PREFERENCE:
      'Record an opt-in or opt-out with its evidence; the latest one of a channel applies',
    DETAIL: 'One customer and their leads in your locations, newest first',
  },
} as const;

/** Statuses of a lead that is still being worked; the others close it. */
export const OPEN_LEAD_STATUSES = [
  'not_contacted',
  'follow_up_required',
  'returning_later',
  'attempted_1',
  'attempted_2',
  'attempted_3',
  'attempted_4',
  'working',
  'vehicle_not_available',
  'budget_too_low',
  'in_finance',
  'pre_qualified',
  'not_qualified',
  'only_sell',
  'appointment_booked',
  'open',
  'nurture',
] as const;

/** The quick filters of the list; new_this_month is by created date, in APP_TIME_ZONE. */
export const CUSTOMER_FILTERS = ['all', 'open_lead', 'no_open_lead', 'new_this_month'] as const;

export const CONTACT_CHANNELS = ['email', 'sms', 'phone', 'whatsapp'] as const;
export const PREFERRED_CHANNELS = [...CONTACT_CHANNELS, 'no_preference'] as const;
export const CONTACT_PREFERENCES = ['unknown', 'opted_in', 'opted_out'] as const;
export const CUSTOMER_LIMITS = { NAME_MAX: 100, LANGUAGE_MAX: 10 } as const;
export const FLAG_EVIDENCE = 'Changed on the customer';

/** last_activity and since are newest first; name is A to Z. */
export const CUSTOMER_SORTS = ['last_activity', 'name', 'since'] as const;
