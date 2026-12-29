import { OPEN_LEAD_STATUSES } from '../customers/customers.constants';
import { LEAD_STATUSES } from './leads.constants';
import type { LeadStatusItem } from './leads.types';

/** The names people see; a renamed status changes here only. */
const LEAD_STATUS_LABELS: Readonly<Record<(typeof LEAD_STATUSES)[number], string>> = {
  not_contacted: 'Not Contacted',
  follow_up_required: 'Follow-up Required',
  returning_later: 'Returning Later',
  attempted_1: 'Attempted 1',
  attempted_2: 'Attempted 2',
  attempted_3: 'Attempted 3',
  attempted_4: 'Attempted 4',
  working: 'Working',
  junk_lead: 'Junk Lead',
  vehicle_not_available: 'Vehicle Not Available',
  budget_too_low: 'Budget Too Low',
  in_finance: 'In Finance',
  pre_qualified: 'Pre-qualified',
  not_qualified: 'Not Qualified',
  bought_elsewhere: 'Bought Elsewhere',
  sold: 'Sold',
  only_sell: 'Only Sell',
  acquired: 'Acquired',
  appointment_booked: 'Appointment Booked',
  open: 'Open',
  nurture: 'Nurture',
  lost: 'Lost',
  junk: 'Junk',
};
/**
 * The statuses offered in dropdowns: five to work a lead with, and the three that close it. The
 * others stay valid for leads that already have them; add one here to offer it again.
 */
const ACTIVE_LEAD_STATUSES: readonly string[] = [
  'not_contacted',
  'follow_up_required',
  'returning_later',
  'working',
  'in_finance',
  'sold',
  'lost',
  'junk',
];

const OPEN_STATUSES: readonly string[] = OPEN_LEAD_STATUSES;

/** The fixed list of statuses, in the order to show them. */
export const LEAD_STATUS_ITEMS: readonly LeadStatusItem[] = LEAD_STATUSES.map((code) => ({
  code,
  label: LEAD_STATUS_LABELS[code],
  isOpen: OPEN_STATUSES.includes(code),
  isActive: ACTIVE_LEAD_STATUSES.includes(code),
}));
