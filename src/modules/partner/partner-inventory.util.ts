import { ERROR_CODE, MESSAGES } from '@common/constants';
import { AppException } from '@common/utils/app.exception';
import type { SyncOutcome } from './inventory-sync.types';
import { isRecord, nameKey } from './partner-payload.util';
import type { InventoryResult } from './partner.types';
import { NESTED_DEPTH, VEHICLE_FIELDS, VEHICLE_LIST_KEYS } from './vehicle-fields.constants';

const VIN_KEYS = VEHICLE_FIELDS.vin.map(nameKey);

/** The list of a wrapper: the only list of objects in it, or the one under a known key. */
const findList = (body: unknown, depth = 0): unknown[] | undefined => {
  if (Array.isArray(body)) {
    return body as unknown[];
  }
  if (!isRecord(body) || depth > NESTED_DEPTH) {
    return undefined;
  }
  const entries = Object.entries(body);
  const lists = entries.filter(([, value]) => Array.isArray(value) && value.every(isRecord));
  const known = VEHICLE_LIST_KEYS.flatMap(
    (name) => lists.find(([key]) => key.toLowerCase() === name)?.[1] ?? [],
  );
  if (lists.length) {
    return lists.length === 1 ? findList(lists[0]?.[1]) : known.length ? known : undefined;
  }
  return entries.map(([, value]) => findList(value, depth + 1)).find((list) => list !== undefined);
};

/** The vehicles of a body: a plain list, a list inside a wrapper, or one vehicle by itself. */
export const vehicleList = (body: unknown): unknown[] => {
  const isVehicle =
    isRecord(body) && Object.keys(body).some((key) => VIN_KEYS.includes(nameKey(key)));
  const list = isVehicle ? [body] : findList(body);
  if (!list) {
    throw new AppException(ERROR_CODE.VALIDATION_FAILED, MESSAGES.DETAIL.VEHICLES_LIST);
  }
  return list;
};

/** The answer of a call: the counts, and each vehicle that was not saved. */
export const resultOf = (outcomes: SyncOutcome[]): InventoryResult => {
  const counts = { created: 0, updated: 0, sold: 0, unchanged: 0, skipped: 0, failed: 0 };
  outcomes.forEach(({ result }) => {
    counts[result] += 1;
  });
  const errors = outcomes
    .filter(({ result }) => result === 'failed')
    .map(({ row: { index, input }, message }) => ({
      index,
      stockNumber: input?.stockNumber ?? null,
      vin: input?.vin || null,
      message: message ?? '',
    }));
  return { ...counts, errors };
};
