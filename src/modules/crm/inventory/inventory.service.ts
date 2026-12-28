import { Injectable } from '@nestjs/common';
import { ERROR_CODE } from '@common/constants';
import type { PaginatedList } from '@common/types/pagination.types';
import { AppException } from '@common/utils/app.exception';
import { toPaginatedList } from '@common/utils/pagination.util';
import { LocationScopeService } from '../scope/location-scope.service';
import { toVehicleDetail } from './inventory-detail.util';
import { InventoryRepository } from './inventory.repository';
import type { ListVehiclesDto, VehicleDetail, VehicleListItem } from './inventory.types';
import { toListItem, vehicleName, vehicleOrder, vehicleWhere } from './inventory.util';

@Injectable()
export class InventoryService {
  constructor(
    private readonly inventoryRepository: InventoryRepository,
    private readonly locationScope: LocationScopeService,
  ) {}

  async list({
    page,
    limit,
    sort,
    ...filters
  }: ListVehiclesDto): Promise<PaginatedList<VehicleListItem>> {
    const now = Date.now();
    const [rows, total] = await this.inventoryRepository.list(
      vehicleWhere(filters, now),
      vehicleOrder(sort),
      { page, limit },
    );
    return toPaginatedList(
      rows.map((row) => toListItem(row, now)),
      total,
      { page, limit },
    );
  }

  async detail(id: string): Promise<VehicleDetail> {
    const row = await this.inventoryRepository.findDetail(id);
    if (!row) {
      throw new AppException(ERROR_CODE.NOT_FOUND);
    }
    const leads = await this.inventoryRepository.findLeads(
      id,
      await this.locationScope.allowedIds(),
    );
    return toVehicleDetail(row, leads, Date.now());
  }

  /** List rows of the dealership's vehicles among the ids, by id; a missing id is left out. */
  async itemsOf(ids: string[]): Promise<Map<string, VehicleListItem>> {
    const rows = ids.length ? await this.inventoryRepository.findRowsByIds(ids) : [];
    const now = Date.now();
    return new Map(rows.map((row) => [row.id, toListItem(row, now)]));
  }

  /** Names of the dealership's vehicles among the ids, by id; a missing id is left out. */
  async namesOf(ids: string[]): Promise<Map<string, string>> {
    if (!ids.length) {
      return new Map();
    }
    const vehicles = await this.inventoryRepository.findByIds(ids);
    return new Map(vehicles.map((vehicle) => [vehicle.id, vehicleName(vehicle)]));
  }
}
