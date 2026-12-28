export const LEADS_API = {
  TAG: 'CRM: leads',
  ROUTE: 'leads',
  STATS: 'stats',
  SUMMARY: {
    CREATE: 'Create a lead; a customer with the same phone or email is reused',
    LIST: 'List leads of your locations; junk is hidden unless status_code=junk',
    STATS: 'Counts for the leads page and the people who can own a lead',
  },
} as const;

export const LEAD_SOURCES = [
  'meta_ads',
  'website',
  'google_ads',
  'walk_in',
  'phone_up',
  'referral',
] as const;
export const LEAD_STATUSES = ['open', 'working', 'nurture', 'sold', 'lost', 'junk'] as const;
export const LEAD_TYPES = ['finance', 'lease', 'cash'] as const;
export const JOURNEY_STAGES = [
  'created',
  'contacted',
  'appointment',
  'visit',
  'test_drive',
  'numbers',
  'sold',
] as const;
/** A new lead can start at any stage but sold; selling has its own request. */
export const START_STAGES = JOURNEY_STAGES.filter((stage) => stage !== 'sold');
/** Only retail for now; fleet buyers may come back later. */
export const CUSTOMER_KINDS = ['retail'] as const;
export const TIMEFRAMES = ['this_week', 'this_month', 'three_months', 'browsing'] as const;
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
  CAMPAIGN_MAX: 120,
  /** Dollars; above any car deal, to stop typing mistakes. */
  AMOUNT_MAX: 10_000_000,
} as const;
