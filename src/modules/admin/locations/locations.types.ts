import type { LocationStatus, Prisma } from '@prisma/client';
import type { z } from 'zod';
import type { locationSchema } from './dto/location.dto';

export type LocationDto = z.infer<typeof locationSchema>;

export const LOCATION_SELECT = {
  id: true,
  name: true,
  status: true,
  streetAddress: true,
  city: { select: { name: true } },
  country: true,
  postalCode: true,
} satisfies Prisma.LocationSelect;

export type LocationRow = Prisma.LocationGetPayload<{ select: typeof LOCATION_SELECT }>;

/** A location as the API returns it. */
export interface LocationItem {
  id: string;
  name: string;
  /** The address parts are null for a location saved before they were asked. */
  streetAddress: string | null;
  city: string;
  country: string | null;
  postalCode: string | null;
  status: LocationStatus;
}
