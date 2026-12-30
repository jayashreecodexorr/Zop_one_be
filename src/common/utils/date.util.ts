import { LIMITS } from '@common/constants';
import type { DayRange } from '@common/types/date.types';

const MINUTES_PER_HOUR = LIMITS.HOUR_MS / LIMITS.MINUTE_MS;

/** "YYYY-MM-" of a "YYYY-MM-DD" date. */
const MONTH_PREFIX = 8;

/** Minutes the time zone is ahead of UTC at that moment, for example -300 for Toronto in winter. */
const offsetMinutes = (at: Date, timeZone: string): number => {
  const name = new Intl.DateTimeFormat('en-US', { timeZone, timeZoneName: 'longOffset' })
    .formatToParts(at)
    .find(({ type }) => type === 'timeZoneName')?.value;
  const [, sign = '+', hours = '0', minutes = '0'] =
    /GMT([+-])(\d{2}):(\d{2})/.exec(name ?? '') ?? [];
  const total = Number(hours) * MINUTES_PER_HOUR + Number(minutes);
  return sign === '-' ? -total : total;
};

/** Start of the month of `at` in the time zone. */
export const monthStart = (at: Date, timeZone: string): Date => {
  const local = new Intl.DateTimeFormat('en-CA', { timeZone }).format(at);
  return dayRange(new Date(`${local.slice(0, MONTH_PREFIX)}01T12:00:00Z`), timeZone).start;
};

/** Start and end (exclusive) of the day of `at` in the time zone. */
export const dayRange = (at: Date, timeZone: string): DayRange => {
  const local = new Intl.DateTimeFormat('en-CA', { timeZone }).format(at);
  const midnightUtc = new Date(`${local}T00:00:00Z`);
  const start = new Date(
    midnightUtc.getTime() - offsetMinutes(midnightUtc, timeZone) * LIMITS.MINUTE_MS,
  );
  return { start, end: new Date(start.getTime() + LIMITS.DAY_MS) };
};

/** Both on the same calendar day in the time zone. */
export const isSameDay = (a: Date, b: Date, timeZone: string): boolean =>
  dayRange(a, timeZone).start.getTime() === dayRange(b, timeZone).start.getTime();
