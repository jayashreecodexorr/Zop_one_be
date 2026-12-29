import { LIMITS } from '@common/constants';
import { textOf } from './partner-payload.util';
import {
  DATE_MIN,
  FALSE_WORDS,
  INT_MAX,
  KM_PER_MILE,
  MONTHS,
  SECONDS_LIMIT,
  SPEC_MAX,
  TRUE_WORDS,
} from './vehicle-fields.constants';

/** The first number of a value: "$32,000.00", "32 000 $" and "5 Seater" work. */
const decimalOf = (value: unknown): number | undefined => {
  const text = textOf(value).replace(/(?<=\d)[,\s](?=\d{3}(?!\d))/g, '');
  const [found] = /-?\d+(\.\d+)?/.exec(text) ?? [];
  return found === undefined ? undefined : Number(found);
};

/** A whole number in the range; anything else is undefined. */
export const numberOf = (value: unknown, min = 0, max = INT_MAX): number | undefined => {
  const rounded = Math.round(decimalOf(value) ?? Number.NaN);
  return rounded >= min && rounded <= max ? rounded : undefined;
};

export const shortText = (value: unknown): string | undefined =>
  textOf(value).slice(0, LIMITS.NAME_MAX) || undefined;

export const flagOf = (value: unknown): boolean | undefined => {
  const text = textOf(value).toLowerCase();
  if (TRUE_WORDS.includes(text)) {
    return true;
  }
  return FALSE_WORDS.includes(text) ? false : undefined;
};

/** Kilometres; a value in miles (by its unit, its text or its field) is converted. */
export const kilometresOf = (
  odometer: unknown,
  unit: unknown,
  miles: unknown,
): number | undefined => {
  const isMiles =
    /^mi/i.test(textOf(unit)) || (!textOf(unit) && /\d\s*mi(les?)?\b/i.test(textOf(odometer)));
  const inKm = numberOf(odometer);
  const inMiles = isMiles || inKm === undefined ? (isMiles ? inKm : numberOf(miles)) : undefined;
  return inMiles === undefined ? inKm : Math.round(inMiles * KM_PER_MILE);
};

/** "3.5L V6" and "2.0 litres", or a plain "2.0". */
export const litresOf = (...values: unknown[]): number | undefined =>
  values
    .map((value) => {
      const text = textOf(value);
      const [, found] =
        /(?<![\d.])(\d{1,2}(?:\.\d+)?)\s*(?:l\b|lit)/i.exec(text) ??
        /^(\d{1,2}(?:\.\d+)?)$/.exec(text) ??
        [];
      return Number(found);
    })
    .find((litres) => litres > 0 && litres <= SPEC_MAX.LITRES);

/** A number field, or "6 Cylinder", "V6" and "I4" in the engine text. */
export const cylindersOf = (cylinders: unknown, ...engines: unknown[]): number | undefined => {
  const inText = engines.map((engine) => {
    const [, before, after] = /(\d{1,2})[\s-]*cyl|\b[vih]-?(\d{1,2})\b/i.exec(textOf(engine)) ?? [];
    return before ?? after;
  });
  return [cylinders, ...inText]
    .map((value) => numberOf(value, 1, SPEC_MAX.CYLINDERS))
    .find((count) => count !== undefined);
};

/** "2026-10-02", "2026-10-02 07:31:06" (no zone: UTC), "10/02/2026" (month first) and Unix times. */
export const dateOf = (value: unknown): Date | undefined => {
  const text = textOf(value);
  const [, first = '', second = '', year = ''] = /^(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(text) ?? [];
  const [month, day] = Number(first) > MONTHS ? [second, first] : [first, second];
  let time: number;
  if (/^\d{10,13}(\.\d+)?$/.test(text)) {
    time = Number(text) * (Number(text) < SECONDS_LIMIT ? LIMITS.SECOND_MS : 1);
  } else if (year) {
    time = Date.UTC(Number(year), Number(month) - 1, Number(day));
  } else {
    const iso = text.replace(/^(\d{4}-\d{2}-\d{2}) (?=\d)/, '$1T');
    time = Date.parse(/T[\d:.]+$/.test(iso) ? `${iso}Z` : iso);
  }
  return time >= DATE_MIN ? new Date(time) : undefined;
};
