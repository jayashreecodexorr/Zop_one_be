import { LIMITS } from '@common/constants';
import type { ExtraDetail, FieldMap } from './partner.types';

export const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** "Stock_Number", "stock-number" and "stockNumber" all give "stocknumber". */
const nameKey = (name: string): string => name.toLowerCase().replace(/[\s_-]/g, '');

/** The top-level fields of a partner object by plain name, so case, "_" and "-" are ignored. */
export const fieldsOf = (record: Record<string, unknown>): FieldMap =>
  new Map(Object.entries(record).map(([key, value]) => [nameKey(key), { key, value }]));

/** The value of the first alias the object has, and marks its key as used. */
export const pickField = (
  fields: FieldMap,
  aliases: readonly string[],
  used: Set<string>,
): unknown => {
  for (const alias of aliases) {
    const field = fields.get(nameKey(alias));
    if (field !== undefined) {
      used.add(field.key);
      return field.value;
    }
  }
  return undefined;
};

/** Text of a plain value; objects and missing values give an empty text. */
export const textOf = (value: unknown): string => {
  if (typeof value === 'string') {
    return value.trim();
  }
  return typeof value === 'number' || typeof value === 'boolean' ? String(value) : '';
};

const isPlain = (value: unknown): boolean => value === null || typeof value !== 'object';

const addDetail = (details: ExtraDetail[], key: string, value: string): void => {
  if (details.length < LIMITS.EXTRA_DETAILS_MAX && value !== '') {
    details.push({ key, value: value.slice(0, LIMITS.EXTRA_TEXT_MAX) });
  }
};

/** Nested keys joined with dots, values as text, lists of plain values as comma lists. */
const flatten = (value: unknown, key: string, details: ExtraDetail[]): void => {
  if (Array.isArray(value) && value.every(isPlain)) {
    addDetail(details, key, value.map(textOf).filter(Boolean).join(', '));
  } else if (Array.isArray(value)) {
    value.forEach((item, index) => flatten(item, `${key}.${index}`, details));
  } else if (isRecord(value)) {
    Object.entries(value).forEach(([child, item]) => flatten(item, `${key}.${child}`, details));
  } else {
    addDetail(details, key, textOf(value));
  }
};

/** Every field that filled no column, as text pairs (at most EXTRA_DETAILS_MAX). */
export const extraDetailsOf = (
  record: Record<string, unknown>,
  used: Set<string>,
): ExtraDetail[] => {
  const details: ExtraDetail[] = [];
  Object.entries(record)
    .filter(([key]) => !used.has(key))
    .forEach(([key, value]) => flatten(value, key, details));
  return details;
};
