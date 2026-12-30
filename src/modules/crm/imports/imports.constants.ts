import { PERMISSION } from '@common/constants';
import { nameKey } from '@modules/partner/partner-payload.util';
import { VEHICLE_FIELDS } from '@modules/partner/vehicle-fields.constants';

const MEGABYTE = 1024 * 1024;
const HOUR_MS = 60 * 60 * 1000;

export const IMPORTS_API = {
  TAG: 'CRM: import',
  ROUTE: 'imports',
  PREVIEW: 'preview',
  VALIDATE: 'validate',
  SUMMARY: {
    PREVIEW:
      'Upload a CSV (multipart: field type first, then file). Returns fileId, the guessed column fields and a check of the rows; nothing is saved',
    VALIDATE: 'Check the rows again with your column mapping; nothing is saved',
    RUN: 'Import the uploaded file with your column mapping',
  },
} as const;

export const IMPORT_TYPES = ['leads', 'customers', 'inventory'] as const;

/** The fields each import can fill; a column mapped to skip is left out. */
export const IMPORT_FIELDS = {
  leads: [
    'full_name',
    'first_name',
    'last_name',
    'phone',
    'email',
    'source',
    'purchase_type',
    'vehicle',
    'notes',
  ],
  customers: ['full_name', 'first_name', 'last_name', 'phone', 'email'],
  inventory: [
    'stock_number',
    'vin',
    'year',
    'make',
    'model',
    'trim',
    'model_trim',
    'exterior_colour',
    'condition',
    'odometer_km',
    'advertised_price',
    'availability',
    'location',
    'interior_colour',
    'body_style',
    'seats',
    'transmission',
    'drivetrain',
    'fuel_type',
    'engine',
    'doors',
    'displacement',
    'odometer_unit',
    'stock_date',
    'sub_status',
    'special_price',
    'photos',
    'description',
    'features',
  ],
} as const;

/** Leads and customers need leads.create; inventory comes from the DMS, so it needs integrations.manage. */
export const IMPORT_PERMISSION = {
  leads: PERMISSION.LEADS_CREATE,
  customers: PERMISSION.LEADS_CREATE,
  inventory: PERMISSION.INTEGRATIONS_MANAGE,
} as const;

export const SKIP_FIELD = 'skip';

const aliasesOf = (name: keyof typeof VEHICLE_FIELDS): string[] =>
  VEHICLE_FIELDS[name].map(nameKey);

/** The same names as the partner API, so a new name is added in one place only. */
const VEHICLE_ALIASES = {
  stock_number: aliasesOf('stockNumber'),
  vin: aliasesOf('vin'),
  year: aliasesOf('year'),
  make: aliasesOf('make'),
  model: aliasesOf('model'),
  trim: aliasesOf('trim'),
  exterior_colour: aliasesOf('exteriorColour'),
  condition: aliasesOf('condition'),
  availability: aliasesOf('availability'),
  odometer_km: aliasesOf('odometerKm'),
  advertised_price: aliasesOf('advertisedPrice'),
  interior_colour: aliasesOf('interiorColour'),
  body_style: aliasesOf('bodyStyle'),
  seats: aliasesOf('seats'),
  transmission: aliasesOf('transmission'),
  drivetrain: aliasesOf('drivetrain'),
  fuel_type: aliasesOf('fuelType'),
  engine: aliasesOf('engine'),
  doors: aliasesOf('doors'),
  displacement: aliasesOf('displacement'),
  odometer_unit: aliasesOf('odometerUnit'),
  stock_date: aliasesOf('stockedAt'),
  sub_status: aliasesOf('subStatus'),
  special_price: aliasesOf('specialPrice'),
  photos: aliasesOf('photos'),
  description: aliasesOf('description'),
  features: aliasesOf('features'),
};

/** Column headings that guess a field, in lower case with letters and digits only ("E-mail" → "email"). */
export const FIELD_ALIASES: Readonly<Record<string, readonly string[]>> = {
  full_name: ['name', 'fullname', 'customername', 'customer', 'contactname', 'leadname'],
  first_name: ['firstname', 'first', 'fname', 'givenname'],
  last_name: ['lastname', 'last', 'lname', 'surname', 'familyname'],
  phone: [
    'phone',
    'mobile',
    'cell',
    'phonenumber',
    'mobileno',
    'mobilenumber',
    'cellphone',
    'telephone',
    'tel',
  ],
  email: ['email', 'emailaddress', 'mail'],
  source: ['source', 'leadsource', 'channel'],
  purchase_type: ['purchasetype', 'type', 'leadtype', 'dealtype', 'paymenttype'],
  vehicle: ['vehicle', 'vehicleofinterest', 'interest', 'car'],
  notes: ['note', 'notes', 'comment', 'comments', 'message', 'remarks'],
  model_trim: ['modeltrim', 'modelandtrim'],
  location: ['location', 'store', 'branch'],
  ...VEHICLE_ALIASES,
};

/**
 * Words in a source or type cell that pick the value; nothing found uses the default. A source cell
 * is first compared with the sources of the dealership.
 */
export const LEAD_WORDS = {
  source: [
    ['meta_ads', ['facebook', 'meta', 'instagram']],
    ['google_ads', ['google', 'adwords']],
    ['autotrader', ['autotrader', 'auto trader']],
    ['cargurus', ['cargurus', 'car gurus']],
    ['website', ['web', 'site', 'online', 'internet']],
    ['walk_in', ['walk']],
    ['phone_up', ['phone', 'call']],
    ['referral', ['referr']],
  ],
  type: [
    ['finance', ['financ', 'loan']],
    ['cash', ['cash']],
  ],
} as const;

/** An unknown source is Website, as the frontend contract says. */
export const LEAD_DEFAULTS = { source: 'website' } as const;

/** Inventory columns read but not saved as such: model_trim is split into model and trim; one location per dealership. */
export const VEHICLE_READ_ONLY_FIELDS = ['model_trim', 'location'];

export const IMPORT_LIMITS = {
  FILE_MAX_BYTES: 5 * MEGABYTE,
  ROWS_MAX: 5000,
  /** Rows of the check sent back; the counts cover every row. */
  PREVIEW_ROWS: 50,
  /** An uploaded file waits this long for its import. */
  KEEP_MS: 24 * HOUR_MS,
  /** Rows per insert, to stay far below the PostgreSQL limit of values in one query. */
  SAVE_CHUNK: 1000,
  /** The first data row is row 2 of the sheet: row 1 is the header. */
  FIRST_ROW: 2,
  COLUMNS_MAX: 200,
} as const;

export const UPLOAD_FIELDS = { FILE: 'file', TYPE: 'type' } as const;

export const IMPORT_FILE_MODEL = 'ImportFile';
export const IMPORT_FILE_COLLECTION = 'import_files';

/** Why a row is not imported as it is. */
/** The log text of a lead updated by an import. */
export const IMPORT_LOG_DETAIL = 'Updated from an import';

export const ROW_MESSAGE = {
  NAME_MISSING: 'First name is missing',
  CONTACT_MISSING: 'Add a phone or an email',
  PHONE_INVALID: 'Phone needs at least 10 digits',
  EMAIL_INVALID: 'Email is not valid',
  STOCK_MISSING: 'Stock number or VIN is missing',
  VEHICLE_FIELDS: 'Year, make and model are needed for a new vehicle',
  sameAs: (row: number) => `Same as row ${row}; only the last one is used`,
} as const;
