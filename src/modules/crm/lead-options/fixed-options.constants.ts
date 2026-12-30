import * as appraisal from '../appraisals/appraisals.constants';
import * as credit from '../credit/credit.constants';
import { INTEREST_LEVELS, INTEREST_STATUSES } from '../interests/interests.constants';
import { LEAD_KINDS, PAYMENT_FREQUENCIES, TIMEFRAMES, YES_NO } from '../leads/leads.constants';
import { PREFERRED_CHANNELS } from '../customers/customers.constants';
import { VEHICLE_STATUSES } from '../inventory/inventory.constants';
import { BODY_STYLES, REQUEST_STATUSES } from '../lead-records/lead-records.constants';
import { RECEIPT_KINDS, RECEIPT_STATUSES } from '../receipts/receipts.constants';
import { APPOINTMENT_TYPES, TASK_TYPES } from '../schedule/schedule.constants';
import {
  FREQUENCIES,
  PRODUCT_CATEGORIES,
  TAX_CODES,
  TERMS_SOURCES,
} from '../worksheets/worksheets.constants';
import type { OptionItem } from './lead-options.types';
import { toOptions } from './lead-options.util';

const PROVINCE_NAMES = {
  AB: 'Alberta',
  BC: 'British Columbia',
  MB: 'Manitoba',
  NB: 'New Brunswick',
  NL: 'Newfoundland and Labrador',
  NS: 'Nova Scotia',
  NT: 'Northwest Territories',
  NU: 'Nunavut',
  ON: 'Ontario',
  PE: 'Prince Edward Island',
  QC: 'Quebec',
  SK: 'Saskatchewan',
  YT: 'Yukon',
};

/**
 * Lists the code depends on, so people choose from them but add nothing. The names that do not read
 * like their code are written here; a renamed choice changes here only.
 */
export const FIXED_OPTIONS: Readonly<Record<string, readonly OptionItem[]>> = {
  lead_type: toOptions(LEAD_KINDS, { only_sell: 'Only Sell' }),
  timeframe: toOptions(TIMEFRAMES, { one_to_three_months: '1-3 months' }),
  payment_frequency: toOptions(PAYMENT_FREQUENCIES, {
    weekly: 'per week',
    bi_weekly: 'every 2 weeks',
    monthly: 'per month',
  }),
  yes_no: toOptions(YES_NO),
  preferred_channel: toOptions(PREFERRED_CHANNELS, { sms: 'SMS', whatsapp: 'WhatsApp' }),
  language: toOptions(['en', 'fr', 'pa'], { en: 'English', fr: 'French', pa: 'Punjabi' }),
  task_type: toOptions(TASK_TYPES, { sms: 'SMS' }),
  appointment_type: toOptions(APPOINTMENT_TYPES),
  requested_item_status: toOptions(REQUEST_STATUSES),
  body_style: toOptions(BODY_STYLES, { suv: 'SUV' }),
  availability: toOptions(VEHICLE_STATUSES),
  vehicle_status: toOptions(INTEREST_STATUSES),
  interest_level: toOptions(INTEREST_LEVELS),
  credit_status: toOptions(credit.CREDIT_STATUSES, { pre_qualified: 'Pre-qualified' }),
  credit_condition: toOptions(credit.CONDITIONS, { co_signer: 'Co-signer' }),
  co_applicant_role: toOptions(credit.CO_ROLES, {
    co_applicant: 'Co-applicant',
    co_signer: 'Co-signer',
  }),
  relationship: toOptions(credit.RELATIONSHIPS),
  marital_status: toOptions(credit.MARITAL_STATUSES, { common_law: 'Common-law' }),
  housing_status: toOptions(credit.HOUSING_STATUSES),
  employment_type: toOptions(credit.EMPLOYMENT_TYPES, {
    full_time: 'Full-time',
    part_time: 'Part-time',
    self_employed: 'Self-employed',
  }),
  employment_period: toOptions(credit.EMPLOYMENT_PERIODS),
  province: toOptions(credit.PROVINCES, PROVINCE_NAMES),
  appraisal_status: toOptions(appraisal.APPRAISAL_STATUSES, {
    new_request: 'New Request',
    offer_given: 'Offer Given',
    lost_price_low: 'Lost (Price Low)',
    lost_sold_elsewhere: 'Lost (Sold elsewhere)',
    no_response: 'No Response',
  }),
  appraisal_type: toOptions(appraisal.APPRAISAL_TYPES, {
    trade: 'Trade-in',
    only_sell: 'Only Sell',
  }),
  transmission: toOptions(appraisal.TRANSMISSIONS, {
    cvt: 'CVT',
    dual_clutch: 'Dual-clutch',
    single_speed: 'Single-speed',
  }),
  drivetrain: toOptions(appraisal.DRIVETRAINS, {
    fwd: 'FWD',
    rwd: 'RWD',
    awd: 'AWD',
    '4wd': '4WD',
  }),
  fuel_type: toOptions(appraisal.FUEL_TYPES, { plug_in_hybrid: 'Plug-in hybrid' }),
  vehicle_condition: toOptions(appraisal.CONDITIONS),
  accident_history: toOptions(appraisal.ACCIDENT_HISTORIES, {
    reported: 'Accident reported',
    multiple_reported: 'Multiple accidents reported',
  }),
  ownership_status: toOptions(appraisal.OWNERSHIP_STATUSES),
  offer_stage: toOptions(appraisal.OFFER_STAGES, {
    initial: 'Initial offer',
    revised: 'Revised offer',
    final: 'Final offer',
  }),
  offer_response: toOptions(appraisal.OFFER_RESPONSES),
  lien_status: toOptions(appraisal.LIEN_CHECKS),
  photo_view: toOptions(appraisal.PHOTO_VIEWS),
  receipt_kind: toOptions(RECEIPT_KINDS),
  receipt_status: toOptions(RECEIPT_STATUSES),
  product_category: toOptions(PRODUCT_CATEGORIES, { gap: 'GAP', anti_theft: 'Anti-theft' }),
  tax_code: toOptions(TAX_CODES),
  terms_source: toOptions(TERMS_SOURCES),
  installment_frequency: toOptions(FREQUENCIES, {
    bi_weekly: 'Bi-weekly',
    semi_monthly: 'Semi-monthly',
  }),
};
