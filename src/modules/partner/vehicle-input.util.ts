import { LIMITS } from '@common/constants';
import { extraDetailsOf, isRecord, textOf } from './partner-payload.util';
import type { FieldReader, SourceMapping, VehicleInput } from './partner.types';
import { SPEC_MAX, YEAR_RANGE } from './vehicle-fields.constants';
import { featuresOf, linkOf, photosOf } from './vehicle-media.util';
import { conditionOf, specialPriceOf, statusOf } from './vehicle-status.util';
import {
  cylindersOf,
  dateOf,
  flagOf,
  kilometresOf,
  litresOf,
  numberOf,
  shortText,
} from './vehicle-values.util';
import { readerOf } from './vehicle-reader.util';

/** Empty for "N/A", "TBD" and other texts that are not a VIN, so they never match two vehicles. */
const vinOf = (value: unknown): string => {
  const vin = textOf(value).toUpperCase().replace(/[\s-]/g, '');
  return /^(?=.*\d)[A-Z0-9]{5,17}$/.test(vin) ? vin : '';
};

/** Not in the future, so days in stock never go below 0. */
const stockedAtOf = (value: unknown): Date | undefined => {
  const date = dateOf(value);
  return date && new Date(Math.min(date.getTime(), Date.now()));
};

const basicsOf = (pick: FieldReader['pick']) => ({
  year: numberOf(pick('year'), YEAR_RANGE.min, YEAR_RANGE.max),
  make: shortText(pick('make')),
  model: shortText(pick('model')),
  trim: shortText(pick('trim')),
  exteriorColour: shortText(pick('exteriorColour')),
  condition: conditionOf(pick('condition')),
  odometerKm: kilometresOf(pick('odometerKm'), pick('odometerUnit'), pick('odometerMiles')),
  advertisedPrice: numberOf(pick('advertisedPrice')),
  availability: statusOf(pick),
  stockedAt: stockedAtOf(pick('stockedAt')),
});

const specOf = (pick: FieldReader['pick']) => {
  const engine = shortText(pick('engine'));
  const displacement = pick('displacement');
  return {
    vehicleType: shortText(pick('vehicleType')),
    subStatus: shortText(pick('subStatus')),
    bodyStyle: shortText(pick('bodyStyle')),
    interiorColour: shortText(pick('interiorColour')),
    seats: numberOf(pick('seats'), 1, SPEC_MAX.SEATS),
    transmission: shortText(pick('transmission')),
    drivetrain: shortText(pick('drivetrain')),
    fuelType: shortText(pick('fuelType')),
    engine,
    doors: numberOf(pick('doors'), 1, SPEC_MAX.DOORS),
    cylinders: cylindersOf(pick('cylinders'), engine, displacement),
    displacement: litresOf(displacement, engine),
  };
};

const offerOf = (pick: FieldReader['pick']) => ({
  photos: photosOf(pick('photos')),
  description: textOf(pick('description')) || undefined,
  features: featuresOf(pick('features')),
  specialPrice: specialPriceOf(pick),
  isPriceHidden: flagOf(pick('isPriceHidden')),
  hasFinancing: flagOf(pick('hasFinancing')),
  hasFinancingSpecial: flagOf(pick('hasFinancingSpecial')),
  websiteUrl: linkOf(pick('websiteUrl')),
  carfaxUrl: linkOf(pick('carfaxUrl')),
});

/** Null when it is not an object or has neither a stock number nor a VIN. */
export const toVehicleInput = (item: unknown, mapping?: SourceMapping): VehicleInput | null => {
  if (!isRecord(item)) {
    return null;
  }
  const { pick, used } = readerOf(item, mapping);
  const vin = vinOf(pick('vin'));
  // Without a stock number the VIN is used as one
  const stockNumber = textOf(pick('stockNumber')).slice(0, LIMITS.NAME_MAX) || vin;
  if (!stockNumber) {
    return null;
  }
  const columns = { ...basicsOf(pick), ...specOf(pick), ...offerOf(pick) };
  // The id and the change date of the record are not details of the vehicle
  pick('externalId');
  pick('sourceUpdatedAt');
  return { stockNumber, vin, ...columns, extraDetails: extraDetailsOf(item, used) };
};
