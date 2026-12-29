import { VehicleCondition, VehicleStatus, type Prisma } from '@prisma/client';
import type { NewVehicle, VehicleInput } from './partner.types';

/** A vehicle can be created only with a year, make and model. */
export const isNewVehicle = (input: VehicleInput): input is NewVehicle =>
  input.year !== undefined && input.make !== undefined && input.model !== undefined;

/** Fields sent change; missing ones stay. */
export const vehicleChanges = (
  input: VehicleInput,
  stockNumber?: string,
): Prisma.VehicleUpdateInput => ({
  ...input,
  stockNumber,
  vin: input.vin || undefined,
  imageUrl: input.photos?.[0],
});

/** A new vehicle row; fields not sent get their defaults. */
export const newVehicleData = (
  vehicle: NewVehicle,
  dealerId: string,
  locationId: string | null,
): Prisma.VehicleCreateManyInput => ({
  ...vehicle,
  dealerId,
  locationId,
  trim: vehicle.trim ?? '',
  exteriorColour: vehicle.exteriorColour ?? '',
  condition: vehicle.condition ?? VehicleCondition.used,
  odometerKm: vehicle.odometerKm ?? 0,
  advertisedPrice: vehicle.advertisedPrice ?? 0,
  availability: vehicle.availability ?? VehicleStatus.in_stock,
  imageUrl: vehicle.photos?.[0] ?? '',
});
