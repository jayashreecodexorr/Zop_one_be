import { LIMITS } from '@common/constants';
import type { ExtraDetail, FieldReader } from './partner.types';
import { DAILY_FIELDS, TEXT_KEYS } from './vehicle-fields.constants';

export const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** "Stock_Number", "stock-number" and "stockNumber" all give "stocknumber". */
export const nameKey = (name: string): string => name.toLowerCase().replace(/[^a-z0-9]/g, '');

/** Text of a plain value, or of an object such as { id: 4, name: "Ford" }; anything else is empty. */
export const textOf = (value: unknown): string => {
  if (typeof value === 'string') {
    return value.trim();
  }
  if (isRecord(value)) {
    const key = TEXT_KEYS.find((name) => value[name] !== undefined && !isRecord(value[name]));
    return key ? textOf(value[key]) : '';
  }
  return typeof value === 'number' || typeof value === 'boolean' ? String(value) : '';
};

/** Every plain value with its path; a list of plain values is one text. */
export const leavesOf = (value: unknown, path = ''): ExtraDetail[] => {
  if (Array.isArray(value) && !value.some((item) => typeof item === 'object' && item !== null)) {
    return [{ key: path, value: value.map(textOf).filter(Boolean).join(', ') }];
  }
  if (typeof value === 'object' && value !== null) {
    const start = path && `${path}.`;
    return Object.entries(value).flatMap(([key, item]) => leavesOf(item, start + key));
  }
  return [{ key: path, value: textOf(value) }];
};

/** The fields that filled no column, for the vehicle page; the complete payload is in its record. */
export const extraDetailsOf = (
  item: Record<string, unknown>,
  used: FieldReader['used'],
): ExtraDetail[] => {
  const paths = [...used.keys()];
  const isUsed = (key: string) => paths.some((path) => key === path || key.startsWith(`${path}.`));
  return leavesOf(item)
    .filter(
      ({ key, value }) => value !== '' && !isUsed(key) && !DAILY_FIELDS.includes(nameKey(key)),
    )
    .slice(0, LIMITS.EXTRA_DETAILS_MAX)
    .map(({ key, value }) => ({ key, value: value.slice(0, LIMITS.EXTRA_TEXT_MAX) }));
};
