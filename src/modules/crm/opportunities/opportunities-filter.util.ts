import type { Prisma } from '@prisma/client';
import { LIMITS } from '@common/constants';
import { OPEN_LEAD_STATUSES } from '../customers/customers.constants';
import { LOST_STATUSES } from './opportunities.constants';
import type { BoardFilters, BoardScope } from './opportunities.types';

/** Open leads of the locations; a sold stage never shows (the status says sold first). */
export const openWhere = ({ locationIds }: BoardScope): Prisma.LeadWhereInput => ({
  storeId: { in: locationIds },
  statusCode: { in: [...OPEN_LEAD_STATUSES] },
  journeyStage: { not: 'sold' },
});

export const mineWhere = (scope: BoardScope): Prisma.LeadWhereInput => ({
  AND: [openWhere(scope), { ownerId: scope.userId }],
});

export const lostWhere = ({ locationIds }: BoardScope): Prisma.LeadWhereInput => ({
  storeId: { in: locationIds },
  statusCode: { in: [...LOST_STATUSES] },
});

export const boardWhere = (
  { view, owner, source, vehicle, minDays }: BoardFilters,
  scope: BoardScope,
): Prisma.LeadWhereInput => ({
  AND: [
    view === 'mine' ? mineWhere(scope) : openWhere(scope),
    owner ? { ownerId: owner } : {},
    source ? { source } : {},
    vehicle ? { vehicles: { some: { name: { contains: vehicle, mode: 'insensitive' } } } } : {},
    minDays === undefined
      ? {}
      : { stageChangedAt: { lte: new Date(scope.now.getTime() - minDays * LIMITS.DAY_MS) } },
  ],
});
