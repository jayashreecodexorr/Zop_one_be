import { Prisma } from '@prisma/client';

/**
 * The API speaks snake_case (the field dictionary's keys); the code inside uses camelCase.
 * Only plain identifier keys change, so data keys like "leads.viewAll", ids or "OWNER" stay as they are.
 */
const CAMEL_KEY = /^[a-z][a-zA-Z0-9]*$/;
const SNAKE_KEY = /^[a-z][a-z0-9]*(_[a-z0-9]+)+$/;

export const toSnake = (key: string): string =>
  CAMEL_KEY.test(key) ? key.replace(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`) : key;

export const toCamel = (key: string): string =>
  SNAKE_KEY.test(key)
    ? key.replace(/_([a-z0-9])/g, (_match, letter: string) => letter.toUpperCase())
    : key;

const isPlainObject = (value: unknown): value is Record<string, unknown> => {
  if (value === null || typeof value !== 'object') {
    return false;
  }
  const proto: unknown = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
};

const renameKeys = (value: unknown, rename: (key: string) => string): unknown => {
  if (Array.isArray(value)) {
    return value.map((item) => renameKeys(item, rename));
  }
  // Money and rates leave the API as numbers
  if (Prisma.Decimal.isDecimal(value)) {
    return value.toNumber();
  }
  if (!isPlainObject(value)) {
    return value;
  }
  return Object.fromEntries(
    Object.entries(value).map(([key, item]) => [rename(key), renameKeys(item, rename)]),
  );
};

/** Response data: camelCase keys to snake_case, at every depth. */
export const snakeKeys = (value: unknown): unknown => renameKeys(value, toSnake);

/** Request body and query: snake_case keys to camelCase, at every depth. */
export const camelKeys = (value: unknown): unknown => renameKeys(value, toCamel);
