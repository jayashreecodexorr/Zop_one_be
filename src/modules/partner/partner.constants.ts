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

/** Why a vehicle a source sent is not in the inventory. */
export const SYNC_MESSAGE = {
  NO_IDENTITY: 'No stock number or VIN was found; map the field that holds it',
  SAME_VEHICLE:
    'Another vehicle of this source has the same stock number or VIN; the newest is used',
  NOT_COMPLETE: 'A new vehicle needs a year, make and model; map the fields that hold them',
} as const;

/** A slow save may take long over a far connection. */
export const SYNC_TRANSACTION = { maxWait: 10_000, timeout: 60_000 } as const;
