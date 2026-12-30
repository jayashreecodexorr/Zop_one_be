import type { Prisma } from '@prisma/client';
import { LIMITS } from '@common/constants';
import { toCamel } from '@common/utils/case.util';
import { ISO_DATE_LENGTH } from './inventory.constants';
import type {
  DateRange,
  ListVehiclesDto,
  NumberRange,
  VehicleFilters,
  VehicleListItem,
  VehicleNameParts,
  VehicleRow,
} from './inventory.types';

/** "2024 Honda Civic EX", as the frontend shows it. */
export const vehicleName = ({ year, make, model, trim }: VehicleNameParts): string =>
  [year, make, model, trim].filter(Boolean).join(' ');

const TEXT_FIELDS = ['stockNumber', 'vin', 'make', 'model', 'trim'] as const;

/** Every word must match a field, so "civic 2024" finds the 2024 Civics. */
export const vehicleSearch = (search = ''): Prisma.VehicleWhereInput[] =>
  search
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => {
      const year = Number(word);
      return {
        OR: [
          ...TEXT_FIELDS.map((field) => ({ [field]: { contains: word, mode: 'insensitive' } })),
          ...(Number.isInteger(year) ? [{ year }] : []),
        ],
      };
    });

const range = (min?: number, max?: number): NumberRange | undefined =>
  min === undefined && max === undefined
    ? undefined
    : { ...(min === undefined ? {} : { gte: min }), ...(max === undefined ? {} : { lte: max }) };

const daysAgo = (now: number, days: number): Date => new Date(now - days * LIMITS.DAY_MS);

/** Days in stock count whole days since the vehicle came into stock, so the range turns into dates. */
const stockedRange = (now: number, minDays?: number, maxDays?: number): DateRange | undefined =>
  minDays === undefined && maxDays === undefined
    ? undefined
    : {
        ...(minDays === undefined ? {} : { lte: daysAgo(now, minDays) }),
        ...(maxDays === undefined ? {} : { gt: daysAgo(now, maxDays + 1) }),
      };

/** Available means in stock, in transit or reserved; false asks for the rest. */
const availableWhere = (isAvailable: boolean): Prisma.VehicleWhereInput => ({
  availability: isAvailable ? { notIn: ['sold', 'unavailable'] } : { in: ['sold', 'unavailable'] },
});

export const vehicleWhere = (filters: VehicleFilters, now: number): Prisma.VehicleWhereInput => {
  const { search, availability, isAvailable, condition, make, minDays, maxDays } = filters;
  return {
    AND: [
      ...vehicleSearch(search),
      ...(isAvailable === undefined ? [] : [availableWhere(isAvailable)]),
    ],
    availability,
    condition,
    ...(make ? { make: { equals: make, mode: 'insensitive' as const } } : {}),
    advertisedPrice: range(filters.minPrice, filters.maxPrice),
    odometerKm: range(filters.minKm, filters.maxKm),
    stockedAt: stockedRange(now, minDays, maxDays),
  };
};

/** More days in stock means an older stock date, so days_in_stock sorts by stockedAt the other way. */
export const vehicleOrder = (
  sort: ListVehiclesDto['sort'],
): Prisma.VehicleOrderByWithRelationInput[] => {
  const isDesc = sort?.startsWith('-') ?? true;
  const key = toCamel(sort?.replace(/^-/, '') ?? 'created_at');
  const field = key === 'daysInStock' ? 'stockedAt' : key;
  const direction = (key === 'daysInStock') !== isDesc ? 'desc' : 'asc';
  // Kilometres that are not known come last both ways
  const order = field === 'odometerKm' ? { sort: direction, nulls: 'last' as const } : direction;
  return [{ [field]: order }, { id: direction }];
};

export const toListItem = ({ _count, ...vehicle }: VehicleRow, now: number): VehicleListItem => ({
  ...vehicle,
  stockedAt: vehicle.stockedAt.toISOString().slice(0, ISO_DATE_LENGTH),
  daysInStock: Math.floor((now - vehicle.stockedAt.getTime()) / LIMITS.DAY_MS),
  leadCount: _count.leads,
});
