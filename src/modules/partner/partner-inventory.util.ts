import { VehicleCondition, VehicleStatus } from '@prisma/client';
import { ERROR_CODE, LIMITS, MESSAGES } from '@common/constants';
import { AppException } from '@common/utils/app.exception';
import {
  CONDITION_WORDS,
  INT_MAX,
  SEATS_MAX,
  STATUS_WORDS,
  TRUE_WORDS,
  VEHICLE_FIELDS,
  VEHICLE_LIST_KEYS,
  YEAR_RANGE,
} from './partner.constants';
import { extraDetailsOf, fieldsOf, isRecord, pickField, textOf } from './partner-payload.util';
import type { VehicleInput } from './partner.types';

const has = (text: string, words: readonly string[]): boolean =>
  words.some((word) => text.includes(word));

/** The vehicles of a body: a plain list, the only list in it, or one under a known key. */
export const vehicleList = (body: unknown): unknown[] => {
  if (Array.isArray(body)) {
    return body;
  }
  const lists = isRecord(body) ? Object.entries(body).filter(([, v]) => Array.isArray(v)) : [];
  const known = lists.find(([key]) => VEHICLE_LIST_KEYS.includes(key.toLowerCase()));
  const [list] = lists.length === 1 ? lists : known ? [known] : [];
  if (!list || !Array.isArray(list[1])) {
    throw new AppException(ERROR_CODE.VALIDATION_FAILED, MESSAGES.DETAIL.VEHICLES_LIST);
  }
  return list[1];
};

/** A whole number in the range, from a number or a text such as "$32,000". */
const numberOf = (value: unknown, min = 0, max = INT_MAX): number | undefined => {
  const parsed =
    typeof value === 'number' ? value : Number.parseFloat(textOf(value).replace(/[^\d.]/g, ''));
  const rounded = Math.round(parsed);
  return Number.isFinite(parsed) && rounded >= min && rounded <= max ? rounded : undefined;
};

const shortText = (value: unknown): string | undefined =>
  textOf(value).slice(0, LIMITS.NAME_MAX) || undefined;

const statusOf = (status: unknown, sold: unknown): VehicleStatus | undefined => {
  const text = textOf(status).toLowerCase();
  if (TRUE_WORDS.includes(textOf(sold).toLowerCase()) || has(text, STATUS_WORDS.sold)) {
    return VehicleStatus.sold;
  }
  if (has(text, STATUS_WORDS.unavailable) || has(text, STATUS_WORDS.reserved)) {
    return has(text, STATUS_WORDS.reserved) ? VehicleStatus.reserved : VehicleStatus.unavailable;
  }
  if (has(text, STATUS_WORDS.inTransit)) {
    return VehicleStatus.in_transit;
  }
  return text || sold !== undefined ? VehicleStatus.in_stock : undefined;
};

const conditionOf = (value: unknown): VehicleCondition | undefined => {
  const text = textOf(value).toLowerCase();
  if (has(text, CONDITION_WORDS.used)) {
    return VehicleCondition.used;
  }
  return has(text, CONDITION_WORDS.new) ? VehicleCondition.new : undefined;
};

/** Null when it is not an object or has neither a stock number nor a VIN. */
export const toVehicleInput = (item: unknown): VehicleInput | null => {
  if (!isRecord(item)) {
    return null;
  }
  const fields = fieldsOf(item);
  const used = new Set<string>();
  const field = (name: keyof typeof VEHICLE_FIELDS) =>
    pickField(fields, VEHICLE_FIELDS[name], used);
  const vin = textOf(field('vin')).toUpperCase().slice(0, LIMITS.NAME_MAX);
  // Without a stock number the VIN is used as one
  const stockNumber = textOf(field('stockNumber')).slice(0, LIMITS.NAME_MAX) || vin;
  const input = {
    stockNumber,
    vin,
    year: numberOf(field('year'), YEAR_RANGE.min, YEAR_RANGE.max),
    make: shortText(field('make')),
    model: shortText(field('model')),
    trim: shortText(field('trim')),
    exteriorColour: shortText(field('exteriorColour')),
    condition: conditionOf(field('condition')),
    odometerKm: numberOf(field('odometerKm')),
    advertisedPrice: numberOf(field('advertisedPrice')),
    availability: statusOf(field('availability'), field('sold')),
    bodyStyle: shortText(field('bodyStyle')),
    interiorColour: shortText(field('interiorColour')),
    seats: numberOf(field('seats'), 1, SEATS_MAX),
    transmission: shortText(field('transmission')),
    drivetrain: shortText(field('drivetrain')),
    fuelType: shortText(field('fuelType')),
  };
  return stockNumber ? { ...input, extraDetails: extraDetailsOf(item, used) } : null;
};
