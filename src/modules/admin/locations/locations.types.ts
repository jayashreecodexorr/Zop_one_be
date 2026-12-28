import type { LocationStatus, Prisma } from '@prisma/client';
import type { z } from 'zod';
import type { locationSchema } from './dto/location.dto';

export type LocationDto = z.infer<typeof locationSchema>;

export const LOCATION_SELECT = {
  id: true,
  name: true,
  status: true,
  city: { select: { name: true } },
} satisfies Prisma.LocationSelect;

export type LocationRow = Prisma.LocationGetPayload<{ select: typeof LOCATION_SELECT }>;

/** A location as the API returns it. */
export interface LocationItem {
  id: string;
  name: string;
  city: string;
  status: LocationStatus;
}
