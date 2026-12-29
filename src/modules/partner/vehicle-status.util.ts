import { VehicleCondition, VehicleStatus } from '@prisma/client';
import { LIMITS } from '@common/constants';
import { textOf } from './partner-payload.util';
import type { FieldReader } from './partner.types';
import { dateOf, flagOf, numberOf } from './vehicle-values.util';
import { CONDITION_CODES, CONDITION_WORDS, STATUS_WORDS } from './vehicle-fields.constants';

const has = (text: string, words: readonly string[]): boolean =>
  words.some((word) => text.includes(word));

/** Any other status text, for example "Frontline", means in stock; no status at all is undefined. */
export const statusOf = (pick: FieldReader['pick']): VehicleStatus | undefined => {
  const text = textOf(pick('availability')).toLowerCase();
  const isSold = flagOf(pick('sold'));
  const deleted = pick('deleted');
  if (isSold || (has(text, STATUS_WORDS.sold) && !has(text, STATUS_WORDS.notSold))) {
    return VehicleStatus.sold;
  }
  if (flagOf(deleted) || dateOf(deleted) || has(text, STATUS_WORDS.unavailable)) {
    return VehicleStatus.unavailable;
  }
  if (has(text, STATUS_WORDS.reserved)) {
    return VehicleStatus.reserved;
  }
  if (has(text, STATUS_WORDS.inTransit)) {
    return VehicleStatus.in_transit;
  }
  return text || isSold !== undefined ? VehicleStatus.in_stock : undefined;
};

export const conditionOf = (value: unknown): VehicleCondition | undefined => {
  const text = textOf(value).toLowerCase();
  if (has(text, CONDITION_WORDS.used)) {
    return VehicleCondition.used;
  }
  return has(text, CONDITION_WORDS.new) ? VehicleCondition.new : CONDITION_CODES[text];
};

/** Null when it is switched off, empty or over; undefined when nothing was sent about it. */
export const specialPriceOf = (
  pick: FieldReader['pick'],
  now = Date.now(),
): number | null | undefined => {
  const isOn = flagOf(pick('specialPriceOn'));
  const until = dateOf(pick('specialPriceUntil'));
  const text = pick('specialPrice');
  if (isOn === undefined && text === undefined) {
    return undefined;
  }
  const isOver = until !== undefined && until.getTime() + LIMITS.DAY_MS < now;
  return isOn === false || isOver ? null : (numberOf(text, 1) ?? null);
};
