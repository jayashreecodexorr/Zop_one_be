import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import type { PageArgs } from '@common/types/pagination.types';
import { toPageQuery } from '@common/utils/pagination.util';
import { BaseRepository } from '@database/base.repository';
import { INVENTORY_LIMITS } from './inventory.constants';
import {
  vehicleLeadSelect,
  VEHICLE_DETAIL_SELECT,
  VEHICLE_ROW_SELECT,
  VEHICLE_SELECT,
  type VehicleDetailRow,
  type VehicleItem,
  type VehicleLeadRow,
  type VehicleRow,
} from './inventory.types';

/** this.db adds dealer_id to every query. */
@Injectable()
export class InventoryRepository extends BaseRepository {
  list(
    where: Prisma.VehicleWhereInput,
    orderBy: Prisma.VehicleOrderByWithRelationInput[],
    page: PageArgs,
  ): Promise<[VehicleRow[], number]> {
    return Promise.all([
      this.db.vehicle.findMany({
        where,
        select: VEHICLE_ROW_SELECT,
        orderBy,
        ...toPageQuery(page),
      }),
      this.db.vehicle.count({ where }),
    ]);
  }

  count(where: Prisma.VehicleWhereInput): Promise<number> {
    return this.db.vehicle.count({ where });
  }

  findDetail(id: string): Promise<VehicleDetailRow | null> {
    return this.db.vehicle.findFirst({ where: { id }, select: VEHICLE_DETAIL_SELECT });
  }

  /** Leads of the user's locations that want the vehicle, newest activity first. */
  findLeads(vehicleId: string, locationIds: string[]): Promise<VehicleLeadRow[]> {
    return this.db.lead.findMany({
      where: {
        storeId: { in: locationIds },
        vehicles: { some: { inventoryVehicleId: vehicleId } },
      },
      select: vehicleLeadSelect(this.context.dealerId, vehicleId),
      orderBy: [{ lastActivityAt: { sort: 'desc', nulls: 'last' } }, { createdAt: 'desc' }],
      take: INVENTORY_LIMITS.DETAIL_LEADS_MAX,
    });
  }

  /** List rows of the dealership's vehicles among the ids, for the vehicles of a lead page. */
  findRowsByIds(ids: string[]): Promise<VehicleRow[]> {
    return this.db.vehicle.findMany({ where: { id: { in: ids } }, select: VEHICLE_ROW_SELECT });
  }

  /** The vehicles of this dealership among the ids, to name the vehicles of a lead. */
  findByIds(ids: string[]): Promise<VehicleItem[]> {
    return this.db.vehicle.findMany({ where: { id: { in: ids } }, select: VEHICLE_SELECT });
  }
}
