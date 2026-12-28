import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { BaseRepository } from '@database/base.repository';
import { OPPORTUNITY_LIMITS } from './opportunities.constants';
import {
  cardSelect,
  lostSelect,
  type CardRow,
  type LostRow,
  type StageGroup,
} from './opportunities.types';

/** this.db adds dealer_id and deleted_at to every query. */
@Injectable()
export class OpportunitiesRepository extends BaseRepository {
  cards(where: Prisma.LeadWhereInput): Promise<CardRow[]> {
    return this.db.lead.findMany({
      where,
      select: cardSelect(this.context.dealerId),
      take: OPPORTUNITY_LIMITS.CARDS_MAX,
    });
  }

  async stageGroups(where: Prisma.LeadWhereInput): Promise<StageGroup[]> {
    return this.db.lead.groupBy({ by: ['journeyStage'], where, _count: { _all: true } });
  }

  count(where: Prisma.LeadWhereInput): Promise<number> {
    return this.db.lead.count({ where });
  }

  lost(where: Prisma.LeadWhereInput): Promise<LostRow[]> {
    return this.db.lead.findMany({
      where,
      select: lostSelect(this.context.dealerId),
      orderBy: [
        { closedAt: { sort: 'desc', nulls: 'last' } },
        { updatedAt: 'desc' },
        { id: 'desc' },
      ],
      take: OPPORTUNITY_LIMITS.LOST_MAX,
    });
  }
}
