/**
 * Names other systems use for a vehicle column. Case, spaces, "_" and "-" are ignored and the first
 * name with a value wins. A new common name is added here; a name of one system goes in its mapping.
 */
export const VEHICLE_FIELDS = {
  stockNumber: ['stock_number', 'stock_no', 'stock_num', 'stock', 'stock_id', 'stk_no'],
  vin: ['vin', 'vin_number', 'vin_no', 'vehicle_identification_number'],
  year: ['year', 'model_year', 'vehicle_year'],
  make: ['make', 'make_name', 'brand', 'manufacturer', 'vehicle_make'],
  model: ['model', 'model_name', 'vehicle_model'],
  trim: ['trim', 'trim_name', 'trim_level', 'series'],
  advertisedPrice: [
    'advertised_price',
    'price',
    'list_price',
    'selling_price',
    'sale_price',
    'asking_price',
    'internet_price',
    'retail_price',
  ],
  availability: ['availability', 'status', 'stock_status', 'inventory_status', 'vehicle_status'],
  sold: ['sold', 'is_sold'],
  deleted: ['deleted_at', 'is_deleted', 'deleted'],
  odometerKm: [
    'odometer_km',
    'mileage_km',
    'kilometres',
    'kilometers',
    'mileage',
    'odometer',
    'odometer_reading',
    'odo',
    'kms',
    'km',
  ],
  odometerMiles: ['odometer_miles', 'mileage_miles', 'miles'],
  odometerUnit: [
    'odometer_unit',
    'mileage_unit',
    'km_miles',
    'odometer_type',
    'distance_unit',
    'odometer_units',
  ],
  exteriorColour: [
    'exterior_colour',
    'exterior_color',
    'ext_color',
    'ext_colour',
    'color',
    'colour',
  ],
  condition: ['condition', 'new_used', 'vehicle_type', 'stock_type', 'inventory_type', 'type'],
  vehicleType: ['vehicle_type', 'stock_type', 'inventory_type'],
  subStatus: ['sub_status'],
  bodyStyle: ['body_style', 'body', 'body_type'],
  interiorColour: ['interior_colour', 'interior_color', 'int_color', 'int_colour'],
  seats: ['seats', 'seating', 'passengers', 'seating_capacity', 'passenger_capacity'],
  transmission: ['transmission', 'transmission_type'],
  drivetrain: ['drivetrain', 'drive_train', 'drive_type'],
  fuelType: ['fuel_type', 'fuel'],
  engine: ['engine', 'engine_description', 'engine_type'],
  doors: ['doors', 'door', 'door_count', 'number_of_doors'],
  cylinders: ['cylinders', 'cylinder', 'engine_cylinders'],
  displacement: ['displacement', 'litres', 'liters', 'engine_size', 'engine_displacement'],
  photos: [
    'photos',
    'images',
    'image_urls',
    'photo_urls',
    'pictures',
    'image_list',
    'photo_list',
    'image_url',
    'photo_url',
    'main_image',
    'main_photo',
    'image',
    'photo',
  ],
  description: [
    'description',
    'vehicle_description',
    'comments',
    'dealer_comments',
    'seller_notes',
  ],
  features: ['features', 'custom_features', 'options', 'equipment'],
  stockedAt: [
    'stock_date',
    'stocked_at',
    'date_in_stock',
    'in_stock_date',
    'inventory_date',
    'received_date',
  ],
  specialPrice: ['special_price', 'promo_price', 'discounted_price'],
  specialPriceOn: ['special_price_on'],
  specialPriceUntil: ['special_price_date'],
  isPriceHidden: ['hide_price', 'is_price_hidden', 'price_hidden'],
  hasFinancing: ['financing_on', 'has_financing', 'financing'],
  hasFinancingSpecial: ['financing_special', 'has_financing_special'],
  websiteUrl: ['website_url', 'vehicle_url', 'vdp_url', 'listing_url', 'detail_url'],
  carfaxUrl: ['carfax_url', 'carfax_link', 'carfax'],
  externalId: ['inventory_id', 'vehicle_id', 'external_id', 'unit_id', 'listing_id', 'id'],
  sourceUpdatedAt: ['updated_at', 'last_updated', 'modified_at', 'last_modified', 'date_modified'],
} as const;

/** Too common inside nested objects ({ location: { id } }), so only the top level of the vehicle counts. */
export const TOP_LEVEL_FIELDS: readonly string[] = ['externalId', 'deleted', 'sourceUpdatedAt'];

/** Change by themselves every day, so they neither count as a change nor stay as extra details. */
export const DAILY_FIELDS: readonly string[] = ['daysinstock', 'dis', 'age'];

/** Keys tried first when a body has more than one list. */
export const VEHICLE_LIST_KEYS = ['vehicles', 'inventory', 'items', 'data', 'results', 'records'];

/** The text of an object such as { "id": 4, "name": "Ford" } is found under one of these. */
export const TEXT_KEYS = ['name', 'value', 'label', 'text', 'title', 'amount'];

/** The address of a photo object. */
export const URL_KEYS = ['url', 'src', 'href', 'link', 'image_url', 'photo_url', 'large'];

/** Objects inside a vehicle and wrappers around the list are searched this deep. */
export const NESTED_DEPTH = 3;

export const YEAR_RANGE = { min: 1900, max: 2100 } as const;

/** Largest value of a PostgreSQL integer column. */
export const INT_MAX = 2_147_483_647;

export const SPEC_MAX = { SEATS: 100, DOORS: 10, CYLINDERS: 16, LITRES: 20 } as const;

export const PHOTOS_MAX = 100;
export const FEATURES_MAX = 300;
export const PHOTO_URL_MAX = 2000;

export const KM_PER_MILE = 1.609344;

/** Unix times below this are in seconds, above it in milliseconds. */
export const SECONDS_LIMIT = 100_000_000_000;

/** Earlier dates (0000-00-00, 1970-01-01) mean "not set". */
export const DATE_MIN = Date.UTC(1990, 0, 1);

export const MONTHS = 12;

export const TRUE_WORDS = ['true', 'yes', '1', 'y', 'on'];
export const FALSE_WORDS = ['false', 'no', '0', 'n', 'off'];

export const STATUS_WORDS = {
  sold: ['sold', 'deliver'],
  notSold: ['unsold', 'not sold'],
  inTransit: ['transit', 'incoming', 'coming soon', 'on order'],
  reserved: ['reserv', 'hold', 'sale pending', 'pending sale'],
  unavailable: ['unavailable', 'inactive', 'archived', 'deleted', 'removed'],
} as const;

export const CONDITION_WORDS = {
  new: ['new'],
  used: ['used', 'pre', 'cpo', 'certified'],
} as const;

/** One-letter codes some systems send. */
export const CONDITION_CODES: Readonly<Record<string, 'new' | 'used'>> = { n: 'new', u: 'used' };
