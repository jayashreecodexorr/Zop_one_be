export const LEADS_API = {
  TAG: 'CRM: leads',
  ROUTE: 'leads',
  STATS: 'stats',
  STATUSES: 'statuses',
  SUMMARY: {
    CREATE: 'Create a lead; a customer with the same phone or email is reused',
    LIST: 'List leads of your locations; junk is hidden unless status_code=junk_lead',
    STATS: 'Counts for the leads page and the people who can own a lead',
    STATUSES: 'Every lead status with its name; is_open is false when it closes the lead',
  },
} as const;

/** The 19 choices of the dictionary, in its order. */
export const LEAD_STATUSES = [
  'not_contacted',
  'follow_up_required',
  'returning_later',
  'attempted_1',
  'attempted_2',
  'attempted_3',
  'attempted_4',
  'working',
  'junk_lead',
  'vehicle_not_available',
  'budget_too_low',
  'in_finance',
  'pre_qualified',
  'not_qualified',
  'bought_elsewhere',
  'sold',
  'only_sell',
  'acquired',
  'appointment_booked',
] as const;
/** Hidden from the lists unless the status filter asks for them. */
export const JUNK_STATUS = 'junk_lead';
/** Nobody reached the customer yet; the first contact makes the lead working. */
export const NEW_STATUS = 'not_contacted';
/** retail, wholesale…; cash or finance is purchase_type. */
export const LEAD_KINDS = ['retail', 'wholesale', 'only_sell', 'other'] as const;
export const YES_NO = ['yes', 'no', 'undecided'] as const;
export const PAYMENT_FREQUENCIES = ['weekly', 'bi_weekly', 'monthly'] as const;
export const CONVERSATION_STATES = ['open', 'closed'] as const;
export const TIMEFRAMES = [
  'today',
  'this_week',
  'this_month',
  'one_to_three_months',
  'later',
  'undecided',
] as const;
export const LEAD_TABS = [
  'all',
  'mine',
  'unread',
  'appointments_today',
  'in_showroom',
  'be_back',
] as const;
/** overdue: the next action is past due; missed_appointment: a no-show not rebooked yet. */
export const FOLLOW_UPS = ['overdue', 'no_next_action', 'missed_appointment'] as const;
export const LEAD_SORTS = ['name', 'owner', 'journey', '-name', '-owner', '-journey'] as const;

export const LEAD_LIMITS = {
  VEHICLES_MAX: 10,
  NOTE_MAX: 2000,
  SOCIAL_ID_MAX: 128,
  BDC_MAX: 20,
  /** Dollars; above any car deal, to stop typing mistakes. */
  AMOUNT_MAX: 10_000_000,
} as const;
