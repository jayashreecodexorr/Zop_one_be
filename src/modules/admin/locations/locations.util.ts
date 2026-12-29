import { cleanName, toNameKey } from '@common/utils/text.util';
import { cityInput } from '@modules/cities/cities.util';
import type { LocationDto, LocationItem, LocationRow } from './locations.types';

export const toLocationItem = ({ city, ...location }: LocationRow): LocationItem => ({
  ...location,
  city: city.name,
});

/** Columns of a location to create or change; the city is linked or added. */
export const locationData = ({ name, streetAddress, city, country, postalCode }: LocationDto) => ({
  name: cleanName(name),
  nameKey: toNameKey(name),
  streetAddress: cleanName(streetAddress),
  city: cityInput(city),
  country: cleanName(country),
  postalCode: cleanName(postalCode),
});
