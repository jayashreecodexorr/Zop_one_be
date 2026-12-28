import { Injectable } from '@nestjs/common';
import { PrismaService } from '@database/prisma.service';
import {
  PARTNER_KEY_SELECT,
  type ExistingVehicle,
  type NewVehicle,
  type PartnerKey,
  type PartnerKeyRow,
  type VehicleUpdate,
} from './partner.types';
import { newVehicleData, vehicleChanges } from './partner-vehicle-plan.util';

/**
 * A partner call has no logged-in user, so this does not use BaseRepository: the dealership comes
 * from the checked API key and every query names it.
 */
@Injectable()
export class PartnerRepository {
  constructor(private readonly prisma: PrismaService) {}

  findKey(keyHash: string): Promise<PartnerKeyRow | null> {
    return this.prisma.apiKey.findUnique({ where: { keyHash }, select: PARTNER_KEY_SELECT });
  }

  async markUsed(id: string): Promise<void> {
    await this.prisma.apiKey.update({ where: { id }, data: { lastUsedAt: new Date() } });
  }

  findVehicles(dealerId: string, stocks: string[], vins: string[]): Promise<ExistingVehicle[]> {
    return this.prisma.vehicle.findMany({
      where: { dealerId, OR: [{ stockNumber: { in: stocks } }, { vin: { in: vins } }] },
      select: { id: true, stockNumber: true, vin: true, availability: true },
    });
  }

  /** New vehicles and changes in one transaction. A change keeps the stock number. */
  async saveVehicles(
    { dealerId, locationId }: PartnerKey,
    creates: NewVehicle[],
    updates: VehicleUpdate[],
  ): Promise<void> {
    const created = creates.map((vehicle) => newVehicleData(vehicle, dealerId, locationId));
    await this.prisma.$transaction([
      this.prisma.vehicle.createMany({ data: created, skipDuplicates: true }),
      ...updates.map(({ id, input }) =>
        this.prisma.vehicle.update({ where: { id, dealerId }, data: vehicleChanges(input) }),
      ),
    ]);
  }
}
