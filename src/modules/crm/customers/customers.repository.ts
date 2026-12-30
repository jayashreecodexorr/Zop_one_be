import { Injectable } from '@nestjs/common';
import type { PageArgs } from '@common/types/pagination.types';
import { toPageQuery } from '@common/utils/pagination.util';
import { toPhoneKey } from '@common/utils/phone.util';
import { BaseRepository } from '@database/base.repository';
import { PrismaService } from '@database/prisma.service';
import { TenantContext } from '@middleware/tenant-context';
import { assertSaved } from '../records/records.util';
import { flagChanges } from './customers.util';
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
  type CreatePreferenceDto,
  type UpdateCustomerDto,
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

  preferencesOf(customerId: string) {
    return this.db.contactPreference.findMany({
      where: { customerId },
      select: {
        id: true,
        channel: true,
        preference: true,
        effectiveAt: true,
        evidenceRef: true,
      },
      orderBy: [{ effectiveAt: 'desc' }, { createdAt: 'desc' }],
    });
  }

  /** A flag changed here is also a line in the preference history. */
  update(row: CustomerRow, dto: UpdateCustomerDto, actorId: string): Promise<void> {
    const { rowVersion = row.rowVersion, ...data } = dto;
    const { phone, mobile } = { ...row, ...data };
    const number = phone || mobile;
    return this.db.$transaction(async (tx) => {
      const { count } = await tx.customer.updateMany({
        where: { id: row.id, rowVersion },
        data: {
          ...data,
          phoneKey: number && toPhoneKey(number),
          updatedBy: actorId,
          rowVersion: { increment: 1 },
        },
      });
      assertSaved(count);
      await tx.contactPreference.createMany({
        data: flagChanges(row, dto).map((change) => ({
          ...change,
          dealerId: this.context.dealerId,
          customerId: row.id,
          createdBy: actorId,
        })),
      });
    });
  }

  /** The latest change of the channel decides the opt-out flag. */
  addPreference(customerId: string, dto: CreatePreferenceDto, createdBy: string): Promise<void> {
    const { dealerId } = this.context;
    return this.db.$transaction(async (tx) => {
      await tx.contactPreference.create({ data: { ...dto, dealerId, customerId, createdBy } });
      const latest = await tx.contactPreference.findFirst({
        where: { customerId, channel: dto.channel },
        orderBy: [{ effectiveAt: 'desc' }, { createdAt: 'desc' }],
      });
      const isOut = latest?.preference === 'opted_out';
      const flags = { email: { emailOptOut: isOut }, sms: { smsOptOut: isOut } };
      if (dto.channel === 'email' || dto.channel === 'sms') {
        await tx.customer.updateMany({
          where: { id: customerId },
          data: { ...flags[dto.channel], rowVersion: { increment: 1 } },
        });
      }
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
