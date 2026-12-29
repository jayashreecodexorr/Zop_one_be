import { ISO_DAY_LENGTH } from '@common/constants';
import { APP_CONFIG } from '@config/app.config';

/** YYYY-MM-DD of a calendar-only column. */
export const toDay = (date: Date | null): string | null =>
  date ? date.toISOString().slice(0, ISO_DAY_LENGTH) : null;

/** Today in the dealerships' time zone, as calendar-only columns keep a day. */
export const today = (): Date =>
  new Date(new Intl.DateTimeFormat('en-CA', { timeZone: APP_CONFIG.timeZone }).format(new Date()));
