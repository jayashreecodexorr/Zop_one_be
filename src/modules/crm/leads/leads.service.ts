import { Injectable } from '@nestjs/common';
import { ERROR_CODE, MESSAGES } from '@common/constants';
import type { PaginatedList } from '@common/types/pagination.types';
import { AppException } from '@common/utils/app.exception';
import { toPaginatedList } from '@common/utils/pagination.util';
import { TenantContext } from '@middleware/tenant-context';
import { InventoryService } from '../inventory/inventory.service';
import { JourneyService } from '../journey/journey.service';
import { LeadOptionsService } from '../lead-options/lead-options.service';
import { LocationScopeService } from '../scope/location-scope.service';
import { LeadsRepository } from './leads.repository';
import type {
  CreateLeadDto,
  CreatedLead,
  LeadListItem,
  LeadStats,
  LeadStatsDto,
  ListLeadsDto,
  NamedVehicle,
} from './leads.types';
import { toLeadListItem, toUserSummary } from './leads.util';

const invalid = (detail: string) => new AppException(ERROR_CODE.VALIDATION_FAILED, detail);

@Injectable()
export class LeadsService {
  constructor(
    private readonly leadsRepository: LeadsRepository,
    private readonly inventoryService: InventoryService,
    private readonly leadOptions: LeadOptionsService,
    private readonly journeyService: JourneyService,
    private readonly locationScope: LocationScopeService,
    private readonly context: TenantContext,
  ) {}

  async create(dto: CreateLeadDto): Promise<CreatedLead> {
    const storeId = await this.leadLocation(dto.storeId);
    await this.leadOptions.assertChoices({
      lead_source: dto.sourceId,
      lead_subsource: dto.subsourceId,
      campaign: dto.campaignId,
      purchase_type: dto.purchaseType,
    });
    for (const userId of [dto.financeAdvisorId ?? null, dto.ownerId, ...dto.bdcIds]) {
      await this.assertMember(userId);
    }
    if (dto.customerId && !(await this.leadsRepository.customerExists(dto.customerId))) {
      throw invalid(MESSAGES.DETAIL.CUSTOMER_MISSING);
    }
    const vehicles = await this.nameVehicles(dto.vehicles);
    const actorId = this.context.user.userId;
    const saved = await this.leadsRepository.create({ dto, storeId, vehicles, actorId });
    const steps = await this.journeyService.steps();
    return {
      ...toLeadListItem(saved.row, new Date(), steps),
      isExistingCustomer: saved.isExistingCustomer,
    };
  }

  async list({
    page,
    limit,
    sort,
    storeId,
    ...filters
  }: ListLeadsDto): Promise<PaginatedList<LeadListItem>> {
    const locationIds = await this.locationScope.resolve(storeId);
    const now = new Date();
    const scope = { sort, locationIds, userId: this.context.user.userId, now };
    const [[rows, total], steps] = await Promise.all([
      this.leadsRepository.list(filters, scope, { page, limit }),
      this.journeyService.steps(),
    ]);
    const items = rows.map((row) => toLeadListItem(row, now, steps));
    return toPaginatedList(items, total, { page, limit });
  }

  async stats({ storeId }: LeadStatsDto): Promise<LeadStats> {
    const locationIds = await this.locationScope.resolve(storeId);
    const now = new Date();
    const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
    const scope = { locationIds, userId: this.context.user.userId, now };
    const [counts, members] = await Promise.all([
      this.leadsRepository.countStats(scope, monthStart),
      this.leadsRepository.listMembers(),
    ]);
    return {
      ...counts,
      owners: members.map(toUserSummary),
    };
  }

  /** The given location, or the only one the user has. */
  private async leadLocation(locationId?: string): Promise<string> {
    const allowed = await this.locationScope.allowedIds();
    const chosen = locationId ?? (allowed.length === 1 ? allowed[0] : undefined);
    if (!chosen) {
      throw invalid(MESSAGES.DETAIL.LOCATION_REQUIRED);
    }
    if (!allowed.includes(chosen)) {
      throw new AppException(ERROR_CODE.FORBIDDEN, MESSAGES.DETAIL.LOCATION_NOT_ALLOWED);
    }
    return chosen;
  }

  private async assertMember(userId: string | null): Promise<void> {
    if (userId && !(await this.leadsRepository.isActiveMember(userId))) {
      throw invalid(MESSAGES.DETAIL.ASSIGNEE_INVALID);
    }
  }

  /** Every vehicle must be in the inventory; the first one is primary if none is. */
  private async nameVehicles(vehicles: CreateLeadDto['vehicles']): Promise<NamedVehicle[]> {
    const names = await this.inventoryService.namesOf(
      vehicles.map(({ inventoryVehicleId }) => inventoryVehicleId),
    );
    const hasPrimary = vehicles.some(({ isPrimary }) => isPrimary);
    return vehicles.map(({ inventoryVehicleId, isPrimary }, index) => {
      const name = names.get(inventoryVehicleId);
      if (!name) {
        throw invalid(MESSAGES.DETAIL.VEHICLE_MISSING);
      }
      return { inventoryVehicleId, name, isPrimary: isPrimary || (!hasPrimary && index === 0) };
    });
  }
}
