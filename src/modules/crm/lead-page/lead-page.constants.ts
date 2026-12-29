import { JOURNEY_STAGES } from '../leads/leads.constants';

export const LEAD_PAGE_API = {
  TAG: 'CRM: lead page',
  ROUTE: 'leads',
  BY_ID: ':id',
  ID: 'id',
  SUMMARY: {
    GET: 'The lead page: the lead, its customer, deal side, vehicles and full log (oldest first)',
    UPDATE:
      'Every change of a lead in one call: edit, status (sold = Mark as Sold), flag, next action, appointment, check-in/out, documents',
  },
} as const;

/** Body fields reception (showroom.manage without leads.update) may send. */
export const SHOWROOM_FIELDS: readonly string[] = ['appointment', 'appointmentStatus', 'showroom'];

/** Body fields that work a lead (and the stage): refused on a closed lead unless the same body reopens it. */
export const WORK_FIELDS = [
  'journeyStage',
  'nextAction',
  'nextActionDone',
  'appointment',
  'appointmentStatus',
  'showroom',
  'requestedItems',
] as const;

/** Leads closed by these statuses accept only edits, for example to reopen them; sold never changes. */
export const CLOSED_STATUSES = [
  'sold',
  'acquired',
  'lost',
  'junk',
  'junk_lead',
  'bought_elsewhere',
] as const;

/** The order of the journey; a stage only moves forward by itself. */
export const STAGE_ORDER: readonly string[] = JOURNEY_STAGES;

/** A done action of these types reached the customer, so the lead is contacted. */
export const CONTACT_CHANNELS = { call: 'call', message: 'sms', email: 'email' } as const;

/** Next actions the CRM adds by itself. */
export const AUTO_ACTIONS = {
  REBOOK: 'Rebook missed appointment',
  BE_BACK: 'Be-back call',
  CONFIRM: 'Call to confirm appointment',
} as const;

/** The order of the documents on the lead page; trade_payoff only with a trade-in. */
export const ITEM_KEYS = [
  'drivers_license',
  'insurance',
  'proof_of_income',
  'trade_payoff',
] as const;

export const ITEM_LABELS: Readonly<Record<(typeof ITEM_KEYS)[number], string>> = {
  drivers_license: "Driver's license",
  insurance: 'Insurance',
  proof_of_income: 'Proof of income',
  trade_payoff: 'Trade-in payoff',
};

export const ITEM_STATUSES = ['received', 'requested', 'missing'] as const;

/** Engaged: the customer answered within 48 hours; cooling: within 7 days; cold after that. */
export const ENGAGEMENT_HOURS = { ENGAGED: 48, COOLING: 7 * 24 } as const;

/** Labels of edited fields in the log text, for example "Edited source, vehicles". */
export const FIELD_LABELS: Readonly<Record<string, string>> = {
  storeId: 'store',
  source: 'source',
  campaign: 'campaign',
  purchaseType: 'purchase type',
  vehicles: 'vehicles',
  profile: 'budget',
  tradeIn: 'trade-in',
  isAgreed: 'trade-in agreement',
  subsource: 'subsource',
  leadType: 'lead type',
  financeAdvisorId: 'finance advisor',
  hasTrade: 'trade',
  cosignerAvailable: 'co-signer',
  storeVisitDate: 'store visit date',
  beBackAt: 'be-back time',
  conversationState: 'conversation',
};

export const LEAD_PAGE_LIMITS = {
  TITLE_MAX: 200,
  PURPOSE_MAX: 200,
  REASON_MAX: 500,
} as const;

/** Columns an edit saves as they come. */
export const PLAIN_KEYS = [
  'storeId',
  'source',
  'campaign',
  'purchaseType',
  'subsource',
  'leadType',
  'financeAdvisorId',
  'paymentFrequency',
  'maxBiweeklyBudget',
  'hasTrade',
  'cosignerAvailable',
  'storeVisitDate',
  'beBackAt',
  'conversationState',
] as const;
