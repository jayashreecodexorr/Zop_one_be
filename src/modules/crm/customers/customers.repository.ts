import { Injectable } from '@nestjs/common';
import type { PageArgs } from '@common/types/pagination.types';
import { toPageQuery } from '@common/utils/pagination.util';
import { BaseRepository } from '@database/base.repository';
import { PrismaService } from '@database/prisma.service';
import { TenantContext } from '@middleware/tenant-context';
import { filterSql, hasOpenSql, orderSql, scopeSql } from './customers-query.util';
import {
  CUSTOMER_SELECT,
  customerLeadSelect,
  type CustomerCounts,
  type CustomerFilter,
  type CustomerLeadRow,
  type CustomerRow,
  type CustomerScope,
  type CustomerSort,
  type IdRow,
} from './customers.types';

/**
 * The list is ordered by a value of the leads (last activity), so its page of ids comes from raw SQL,
 * which names dealer_id itself; the rows are then read through this.db.
 */
@Injectable()
export class CustomersRepository extends BaseRepository {
  constructor(
    private readonly prisma: PrismaService,
    context: TenantContext,
  ) {
    super(prisma, context);
  }

  async pageIds(
    scope: CustomerScope,
    filter: CustomerFilter,
    sort: CustomerSort,
    page: PageArgs,
  ): Promise<string[]> {
    const { skip, take } = toPageQuery(page);
    const rows = await this.prisma.$queryRaw<IdRow[]>`
      SELECT c.id FROM customers c
      WHERE ${scopeSql(scope)} AND ${filterSql(filter, scope.monthStart)}
      ORDER BY ${orderSql(sort)} LIMIT ${take} OFFSET ${skip}`;
    return rows.map(({ id }) => id);
  }

  async counts(scope: CustomerScope): Promise<CustomerCounts> {
    const [row] = await this.prisma.$queryRaw<CustomerCounts[]>`
      SELECT count(*)::int AS "all",
        (count(*) FILTER (WHERE ${hasOpenSql}))::int AS "open_lead",
        (count(*) FILTER (WHERE NOT ${hasOpenSql}))::int AS "no_open_lead",
        (count(*) FILTER (WHERE c.created_at >= ${scope.monthStart}))::int AS "new_this_month"
      FROM customers c WHERE ${scopeSql(scope)}`;
    return row ?? { all: 0, open_lead: 0, no_open_lead: 0, new_this_month: 0 };
  }

  findRows(ids: string[]): Promise<CustomerRow[]> {
    return this.db.customer.findMany({ where: { id: { in: ids } }, select: CUSTOMER_SELECT });
  }

  /** Null when the customer has no lead in the locations. */
  findInScope(id: string, locationIds: string[]): Promise<CustomerRow | null> {
    return this.db.customer.findFirst({
      where: { id, leads: { some: { storeId: { in: locationIds }, deletedAt: null } } },
      select: CUSTOMER_SELECT,
    });
  }

  leadsOf(customerId: string, locationIds: string[]): Promise<CustomerLeadRow[]> {
    return this.db.lead.findMany({
      where: { customerId, storeId: { in: locationIds } },
      select: customerLeadSelect(this.context.dealerId),
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    });
  }
}
