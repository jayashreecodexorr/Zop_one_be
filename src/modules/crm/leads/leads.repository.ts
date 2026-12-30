import { Injectable } from '@nestjs/common';
import { LeadStatus, MembershipStatus, type Prisma } from '@prisma/client';
import type { PageArgs } from '@common/types/pagination.types';
import { toPageQuery } from '@common/utils/pagination.util';
import { BaseRepository } from '@database/base.repository';
import { openTradeAppraisal } from '../appraisals/trade-appraisal.util';
import { saveContactChoices } from '../customers/customer-contact.util';
import { sameCustomerWhere } from '../customers/customers.util';
import {
  leadListSelect,
  memberSelect,
  EMPTY_COUNTS,
  type CreatedLeadRow,
  type LeadCounts,
  type LeadFilters,
  type LeadListRow,
  type ListLeadsDto,
  type MemberRow,
  type NewLead,
  type ScopeArgs,
} from './leads.types';
import { newCustomerData, newLeadData } from './lead-create.util';
import { leadListWhere } from './leads-filter.util';
import { leadOrder } from './leads.util';

/** this.db adds dealer_id and deleted_at to every query. */
@Injectable()
export class LeadsRepository extends BaseRepository {
  /** One transaction: the customer (found again or new), then the lead and everything on it. */
  create(lead: NewLead): Promise<CreatedLeadRow> {
    const { dealerId } = this.context;
    const { dto } = lead;
    return this.db.$transaction(async (tx) => {
      const same = sameCustomerWhere(dto.phone || dto.mobile, dto.email);
      const found =
        dto.customerId ??
        (same
          ? (await tx.customer.findFirst({ where: same, orderBy: { createdAt: 'asc' } }))?.id
          : undefined);
      const customerId =
        found ?? (await tx.customer.create({ data: newCustomerData(dto, dealerId) })).id;
      const stamp = { dealerId, createdBy: lead.actorId, updatedBy: lead.actorId };
      await saveContactChoices(tx, customerId, dto, stamp);
      const row = await tx.lead.create({
        data: newLeadData(lead, dealerId, customerId),
        select: leadListSelect(dealerId),
      });
      if (dto.hasTrade === 'yes') {
        await openTradeAppraisal(tx, row.id, dto.sourceId, stamp);
      }
      return { row, isExistingCustomer: found !== undefined };
    });
  }

  list(
    filters: LeadFilters,
    { sort, ...scope }: Pick<ListLeadsDto, 'sort'> & ScopeArgs,
    page: PageArgs,
  ): Promise<[LeadListRow[], number]> {
    const where = leadListWhere(filters, scope);
    return Promise.all([
      this.db.lead.findMany({
        where,
        select: leadListSelect(this.context.dealerId),
        orderBy: leadOrder(sort),
        ...toPageQuery(page),
      }),
      this.db.lead.count({ where }),
    ]);
  }

  /** The counts of the stats, each one query on top of the list scope. */
  async countStats(scope: ScopeArgs, monthStart: Date): Promise<LeadCounts> {
    const tab = (name: ListLeadsDto['tab']) => leadListWhere({ tab: name }, scope);
    const base = tab('all');
    const extras: Record<keyof LeadCounts, Prisma.LeadWhereInput> = {
      total: {},
      mine: tab('mine'),
      unread: { isUnread: true },
      untouched: { lastActivityAt: null },
      soldMonthToDate: { statusCode: LeadStatus.sold, closedAt: { gte: monthStart } },
      appointmentsToday: tab('appointments_today'),
      inShowroom: tab('in_showroom'),
      beBack: tab('be_back'),
    };
    const entries = await Promise.all(
      Object.entries(extras).map(async ([key, extra]) => {
        const count = await this.db.lead.count({ where: { AND: [base, extra] } });
        return [key, count] as const;
      }),
    );
    return { ...EMPTY_COUNTS, ...Object.fromEntries(entries) };
  }

  async listMembers(): Promise<MemberRow[]> {
    const memberships = await this.db.membership.findMany({
      where: { status: MembershipStatus.ACTIVE },
      select: { user: { select: memberSelect(this.context.dealerId) } },
      orderBy: { user: { name: 'asc' } },
    });
    return memberships.map(({ user }) => user);
  }

  async isActiveMember(userId: string): Promise<boolean> {
    const count = await this.db.membership.count({
      where: { userId, status: MembershipStatus.ACTIVE },
    });
    return count > 0;
  }

  async customerExists(id: string): Promise<boolean> {
    return (await this.db.customer.count({ where: { id } })) > 0;
  }
}
