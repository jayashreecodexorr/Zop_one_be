import { VehicleCondition, VehicleStatus, type Prisma } from '@prisma/client';
import type { ExistingVehicle, NewVehicle, VehicleInput, VehiclePlan } from './partner.types';

/** A vehicle can be created only with a year, make and model. */
export const isNewVehicle = (input: VehicleInput): input is NewVehicle =>
  input.year !== undefined && input.make !== undefined && input.model !== undefined;

/** The last vehicle of a stock number in one call wins. */
export const latestByStock = (inputs: (VehicleInput | null)[]): VehicleInput[] => [
  ...new Map(
    inputs.flatMap((input) => (input ? [[input.stockNumber, input] as const] : [])),
  ).values(),
];

/** Which vehicles are new, which change, and the counts for the partner. */
export const planVehicles = (inputs: VehicleInput[], existing: ExistingVehicle[]): VehiclePlan => {
  const byStock = new Map(existing.map((vehicle) => [vehicle.stockNumber, vehicle]));
  const byVin = new Map(existing.filter(({ vin }) => vin).map((vehicle) => [vehicle.vin, vehicle]));
  const plan: VehiclePlan = {
    creates: [],
    updates: [],
    counts: { created: 0, updated: 0, sold: 0, skipped: 0 },
  };
  for (const input of inputs) {
    const match = byStock.get(input.stockNumber) ?? (input.vin ? byVin.get(input.vin) : undefined);
    const isSold = input.availability === VehicleStatus.sold;
    if (match) {
      plan.updates.push({ id: match.id, input });
      plan.counts[isSold && match.availability !== VehicleStatus.sold ? 'sold' : 'updated'] += 1;
    } else if (isNewVehicle(input)) {
      plan.creates.push(input);
      plan.counts[isSold ? 'sold' : 'created'] += 1;
    } else {
      plan.counts.skipped += 1;
    }
  }
  return plan;
};

/** Fields sent change; missing ones stay. The stock number never changes, so it cannot clash. */
export const vehicleChanges = (input: VehicleInput): Prisma.VehicleUpdateInput => ({
  year: input.year,
  make: input.make,
  model: input.model,
  trim: input.trim,
  exteriorColour: input.exteriorColour,
  condition: input.condition,
  odometerKm: input.odometerKm,
  advertisedPrice: input.advertisedPrice,
  availability: input.availability,
  bodyStyle: input.bodyStyle,
  interiorColour: input.interiorColour,
  seats: input.seats,
  transmission: input.transmission,
  drivetrain: input.drivetrain,
  fuelType: input.fuelType,
  extraDetails: input.extraDetails,
  vin: input.vin || undefined,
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
});
