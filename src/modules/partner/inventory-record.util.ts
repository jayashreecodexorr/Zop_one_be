import { createHash } from 'node:crypto';
import { LIMITS } from '@common/constants';
import type { SplitRows, SyncItem, SyncRow } from './inventory-sync.types';
import { isRecord, nameKey, textOf } from './partner-payload.util';
import type { SourceMapping } from './partner.types';
import { DAILY_FIELDS } from './vehicle-fields.constants';
import { toVehicleInput } from './vehicle-input.util';
import { dateOf } from './vehicle-values.util';
import { readerOf } from './vehicle-reader.util';

/** PostgreSQL refuses NUL characters and broken emoji halves in a text, so they are taken out. */
export const cleanPayload = (value: unknown): unknown => {
  if (typeof value === 'string') {
    return value.replaceAll('\0', '').toWellFormed();
  }
  if (Array.isArray(value)) {
    return value.map(cleanPayload);
  }
  return isRecord(value)
    ? Object.fromEntries(
        Object.entries(value).map(([key, item]) => [String(cleanPayload(key)), cleanPayload(item)]),
      )
    : value;
};

/** Keys in one order: the database keeps the fields of a JSON in an order of its own. */
const sorted = (value: unknown): unknown => {
  if (Array.isArray(value)) {
    return value.map(sorted);
  }
  return isRecord(value)
    ? Object.keys(value)
        .sort()
        .map((key) => [key, sorted(value[key])])
    : value;
};

/** Changes when the payload does; fields that count days are left out. */
const hashOf = (payload: unknown): string => {
  const kept = isRecord(payload)
    ? Object.fromEntries(
        Object.entries(payload).filter(([key]) => !DAILY_FIELDS.includes(nameKey(key))),
      )
    : payload;
  return createHash('sha256')
    .update(JSON.stringify(sorted(kept)))
    .digest('hex');
};

/** Records under the source's own id are kept; one under a stock number or a hash can be replaced. */
export const OWN_ID = 'id:';
export const NO_ID = 'hash:';

/** One vehicle of a call, ready to be compared with what is saved. */
export const toSyncRow = (
  { index, payload }: SyncItem,
  mapping: SourceMapping,
  receivedAt: Date,
): SyncRow => {
  const reader = isRecord(payload) ? readerOf(payload, mapping) : null;
  const input = toVehicleInput(payload, mapping);
  const externalId = textOf(reader?.pick('externalId')).slice(0, LIMITS.NAME_MAX);
  const payloadHash = hashOf(payload);
  const [key] = [
    externalId && OWN_ID + externalId,
    input && `stock:${input.stockNumber}`,
    NO_ID + payloadHash,
  ].filter(Boolean);
  return {
    index,
    payload,
    payloadHash,
    externalKey: String(key),
    input,
    sourceUpdatedAt: dateOf(reader?.pick('sourceUpdatedAt')) ?? null,
    receivedAt,
  };
};

/** The same vehicle twice in one list: the last one wins. The others are returned as repeats. */
export const splitRepeats = (rows: SyncRow[]): SplitRows => {
  const seen = new Set<string>();
  const result: SplitRows = { rows: [], repeats: [] };
  for (const row of rows.toReversed()) {
    const { externalKey, input } = row;
    const names = [
      externalKey,
      ...(input ? [`stock:${input.stockNumber}`] : []),
      ...(input?.vin ? [`vin:${input.vin}`] : []),
    ];
    result[names.some((name) => seen.has(name)) ? 'repeats' : 'rows'].push(row);
    names.forEach((name) => seen.add(name));
  }
  return { rows: result.rows.reverse(), repeats: result.repeats };
};
