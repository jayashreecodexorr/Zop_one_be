export const INVENTORY_API = {
  TAG: 'CRM: inventory',
  ROUTE: 'inventory',
  COUNTS: 'summary',
  BY_ID: ':id',
  ID: 'id',
  SUMMARY: {
    LIST: 'List vehicles; search matches stock number, VIN, year, make, model and trim. Filters: availability, is_available (not sold), days in stock, price and kilometres ranges',
    COUNTS:
      'Numbers above the inventory list: all, in stock, in transit, sold, and in stock for 60 or 90 days and more',
    DETAIL:
      'One vehicle: the list row, photos, the leads that want it (your locations) and its timeline. Disclosures and checks are null for now',
  },
} as const;

export const VEHICLE_CONDITIONS = ['new', 'used'] as const;

export const VEHICLE_STATUSES = [
  'in_stock',
  'in_transit',
  'reserved',
  'sold',
  'unavailable',
] as const;

/** Field names as the API sends them (snake_case). */
const SORT_KEYS = [
  'days_in_stock',
  'advertised_price',
  'odometer_km',
  'year',
  'created_at',
  'updated_at',
] as const;

/** A leading "-" sorts high to low. */
export const VEHICLE_SORTS = [...SORT_KEYS, ...SORT_KEYS.map((key) => `-${key}` as const)] as const;

/** Highest values the range filters accept, to stop typing mistakes. */
export const INVENTORY_LIMITS = {
  DAYS_MAX: 3650,
  PRICE_MAX: 10_000_000,
  KILOMETRES_MAX: 2_000_000,
  /** Leads shown on a vehicle page, newest activity first. */
  DETAIL_LEADS_MAX: 200,
} as const;

/** Days in stock from which a vehicle counts as aging, then old. */
export const AGING_DAYS = { OVER_60: 60, OVER_90: 90 } as const;

/** Range filters as [lowest, highest] query names, checked so the lowest is not above the highest. */
export const RANGE_FILTERS = [
  ['minDays', 'maxDays'],
  ['minPrice', 'maxPrice'],
  ['minKm', 'maxKm'],
] as const;

/** "YYYY-MM-DD" is the start of an ISO date-time. */
export const ISO_DATE_LENGTH = 10;

/** Timeline texts of a vehicle page. */
export const TIMELINE_TEXT = {
  ADDED: 'Added from the DMS',
  UPDATED: 'Updated from the DMS',
  SOLD: 'Sold',
  LEAD: 'Lead: ',
} as const;
