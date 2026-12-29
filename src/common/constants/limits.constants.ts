const MINUTE_SECONDS = 60;
const HOUR_SECONDS = 60 * MINUTE_SECONDS;
const DAY_SECONDS = 24 * HOUR_SECONDS;
const MEGABYTE = 1024 * 1024;

export const LIMITS = {
  ACCESS_TOKEN_SECONDS: 15 * MINUTE_SECONDS,
  /** A device is logged out after this time without use; every refresh starts it again. */
  REFRESH_TOKEN_SECONDS: 30 * DAY_SECONDS,
  INVITE_HOURS: 72,
  INVITE_SECONDS: 72 * HOUR_SECONDS,
  /** A super admin's read-only view of a dealership; opening it again reuses it until then. */
  VIEW_SESSION_SECONDS: HOUR_SECONDS,
  /** How long a role read from the database is reused before it is read again. */
  ROLE_CACHE_SECONDS: 60,
  SECOND_MS: 1000,
  BCRYPT_ROUNDS: 12,
  TOKEN_BYTES: 32,
  TOKEN_MAX: 200,
  OTP_LENGTH: 6,
  OTP_MINUTES: 10,
  OTP_SECONDS: 10 * MINUTE_SECONDS,
  /** Wrong tries for one OTP. */
  OTP_ATTEMPTS: 5,
  /** Forgot-password OTPs one user can ask for in PASSWORD_RESET_SECONDS. */
  OTP_SENDS: 5,
  PASSWORD_RESET_SECONDS: HOUR_SECONDS,
  PASSWORD_MIN: 8,
  /** bcrypt ignores everything after 72 bytes. */
  PASSWORD_MAX_BYTES: 72,
  NAME_MAX: 120,
  EMAIL_MAX: 254,
  PHONE_MAX: 20,
  URL_MAX: 500,
  SEARCH_MAX: 100,
  DEVICE_MAX: 255,
  LOGO_MAX_BYTES: 2 * MEGABYTE,
  ATTACHMENT_MAX_BYTES: 10 * MEGABYTE,
  /** How long a file link works after the page was read. */
  FILE_LINK_SECONDS: 15 * MINUTE_SECONDS,
  FILE_NAME_MAX: 255,
  CODE_MAX: 64,
  TEXT_MAX: 255,
  LONG_TEXT_MAX: 10_000,
  MONEY_MAX: 99_999_999,
  PAGE_SIZE_DEFAULT: 20,
  PAGE_SIZE_MAX: 100,
  API_KEY_NAME_MAX: 80,
  /** Body of one partner API call. */
  PARTNER_BODY_MAX_BYTES: 5 * MEGABYTE,
  PARTNER_VEHICLES_MAX: 500,
  /** Vehicles saved in one transaction. */
  PARTNER_VEHICLES_CHUNK: 50,
  /** Calls of one API key in a minute. */
  PARTNER_CALLS_PER_MINUTE: 60,
  MINUTE_MS: MINUTE_SECONDS * 1000,
  HOUR_MS: HOUR_SECONDS * 1000,
  DAY_MS: DAY_SECONDS * 1000,
  /** Partner fields kept as extra details on a record; the rest stay only in the raw copy. */
  EXTRA_DETAILS_MAX: 50,
  EXTRA_TEXT_MAX: 500,
  /** Days the raw copy of a partner call is kept: successful and failed ones. */
  PARTNER_LOG_DAYS: 30,
  PARTNER_FAILED_LOG_DAYS: 90,
} as const;

/** "YYYY-MM-DD" is the start of an ISO date-time. */
export const ISO_DAY_LENGTH = 10;
