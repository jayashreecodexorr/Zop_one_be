import { PARTNER_API } from '../partner.constants';

/** Shown with the partner endpoints in Swagger; this one needs a login token, not an API key. */
export const API_KEYS_API = {
  TAG: PARTNER_API.TAG,
  ROUTE: 'integrations/generate-key',
  SUMMARY: {
    CREATE:
      'Create a partner API key for this dealership. The full key is in this answer only; keep it safe',
  },
} as const;

/** Every key starts with this, so it is easy to spot in code or logs. */
export const KEY_START = 'pk_';

/** prefix: the first characters, shown in the key list. */
export const KEY_PREFIX_LENGTH = 14;

export const KEY_LAST_LENGTH = 4;

export const KEY_EXPIRY_DAYS = [90, 365] as const;
