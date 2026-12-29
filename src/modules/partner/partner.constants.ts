export const PARTNER_API = {
  TAG: 'Partner API',
  ROUTE: 'partner',
  INVENTORY: 'inventory',
  SUMMARY: {
    INVENTORY:
      'Send 1 to 500 vehicles as any JSON: new, changed or sold. Matched by stock number or VIN. Bearer = API key',
  },
} as const;

export const PARTNER_LOG_MODEL = 'PartnerRequest';
export const PARTNER_LOG_COLLECTION = 'partner_requests';

export const PARTNER_SCOPE_KEY = 'partnerScope';

export const BEARER = 'Bearer';

/** Request headers kept in the call log; Authorization is masked. */
export const LOGGED_HEADERS = ['content-type', 'user-agent', 'idempotency-key'] as const;

export const IDEMPOTENCY_HEADER = 'idempotency-key';

export const IDEMPOTENCY_KEY_MAX = 200;

/** Partner field names (case, "_" and "-" ignored) that fill a vehicle column; every other field is an extra detail. */
export const VEHICLE_FIELDS = {
  stockNumber: ['stocknumber', 'stock', 'stock_no'],
  vin: ['vin', 'vin_number'],
  year: ['year'],
  make: ['make'],
  model: ['model'],
  trim: ['trim'],
  advertisedPrice: ['advertised_price', 'price', 'list_price', 'selling_price'],
  availability: ['availability', 'status'],
  sold: ['sold'],
  odometerKm: ['odometer_km', 'kilometres', 'kilometers', 'mileage', 'odometer', 'km'],
  exteriorColour: ['exterior_colour', 'exterior_color', 'color', 'colour'],
  condition: ['condition'],
  bodyStyle: ['body_style', 'body', 'body_type'],
  interiorColour: ['interior_colour', 'interior_color'],
  seats: ['seats', 'seating'],
  transmission: ['transmission'],
  drivetrain: ['drivetrain', 'drive_train'],
  fuelType: ['fuel_type', 'fuel'],
} as const;

/** Keys tried first when a body has more than one list. */
export const VEHICLE_LIST_KEYS = ['vehicles', 'items', 'inventory', 'data'];

export const YEAR_RANGE = { min: 1900, max: 2100 } as const;

/** Largest value of a PostgreSQL integer column. */
export const SEATS_MAX = 100;
export const INT_MAX = 2_147_483_647;

export const TRUE_WORDS = ['true', 'yes', '1', 'y'];

export const STATUS_WORDS = {
  sold: ['sold', 'deliver'],
  inTransit: ['transit'],
  reserved: ['reserv', 'hold'],
  unavailable: ['unavailable'],
} as const;

export const CONDITION_WORDS = {
  new: ['new'],
  used: ['used', 'pre', 'cpo', 'certified'],
} as const;
