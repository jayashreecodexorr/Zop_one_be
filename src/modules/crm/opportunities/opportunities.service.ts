import { Injectable } from '@nestjs/common';
import { ERROR_CODE, PERMISSION } from '@common/constants';
import { AppException } from '@common/utils/app.exception';
import { TenantContext } from '@middleware/tenant-context';
import { RolesService } from '@modules/roles/roles.service';
import { JourneyService } from '../journey/journey.service';
import { LocationScopeService } from '../scope/location-scope.service';
import { OpportunitiesRepository } from './opportunities.repository';
import type {
  BoardDto,
  BoardScope,
  LostDto,
  LostOpportunity,
  OpportunityBoard,
} from './opportunities.types';
import { boardWhere, lostWhere, mineWhere, openWhere } from './opportunities-filter.util';
import { sortCards, toCard, toLost, toStageCounts } from './opportunities.util';

@Injectable()
export class OpportunitiesService {
  constructor(
    private readonly repository: OpportunitiesRepository,
    private readonly scope: LocationScopeService,
    private readonly journeyService: JourneyService,
    private readonly rolesService: RolesService,
    private readonly context: TenantContext,
  ) {}

  /** The All tab and its count need leads.viewAll. */
  async board({ storeId, ...filters }: BoardDto): Promise<OpportunityBoard> {
    const seesAll = await this.seesAll();
    if (filters.view === 'all' && !seesAll) {
      throw new AppException(ERROR_CODE.FORBIDDEN);
    }
    const scope = await this.scopeOf(storeId);
    const where = boardWhere(filters, scope);
    const [rows, groups, mine, all, lost, steps] = await Promise.all([
      this.repository.cards(where),
      this.repository.stageGroups(where),
      this.repository.count(mineWhere(scope)),
      seesAll ? this.repository.count(openWhere(scope)) : null,
      this.repository.count(lostWhere(scope)),
      this.journeyService.steps(),
    ]);
    return {
      stages: toStageCounts(steps, groups),
      items: sortCards(rows.map((row) => toCard(row, scope.now))),
      tabs: { mine, all, lost },
    };
  }

  async lost({ storeId }: LostDto): Promise<LostOpportunity[]> {
    const rows = await this.repository.lost(lostWhere(await this.scopeOf(storeId)));
    return rows.map(toLost);
  }

  private async scopeOf(storeId: string | undefined): Promise<BoardScope> {
    const locationIds = await this.scope.resolve(storeId);
    return { locationIds, userId: this.context.user.userId, now: new Date() };
  }

  private async seesAll(): Promise<boolean> {
    const { roleId, platformRoleId } = this.context.user;
    for (const id of [roleId, platformRoleId]) {
      if (id && (await this.rolesService.hasPermission(id, PERMISSION.LEADS_VIEW_ALL))) {
        return true;
      }
    }
    return false;
  }
}
