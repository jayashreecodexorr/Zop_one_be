import { Injectable } from '@nestjs/common';
import { MembershipStatus } from '@prisma/client';
import { ERROR_CODE, MESSAGES } from '@common/constants';
import { AppException } from '@common/utils/app.exception';
import { BaseRepository } from '@database/base.repository';
import { PrismaService } from '@database/prisma.service';
import { TenantContext } from '@middleware/tenant-context';
import { saveSchedule, toActivity } from './lead-save.util';
import { memberSelect, type MemberRow } from '../leads/leads.types';
import { leadDetailSelect, type LeadDetailRow } from './lead-detail.types';
import { LEAD_STATE_SELECT, type LeadChangeSet, type LeadState } from './lead-page.types';

/** Everything goes through this.db (dealer_id added); a change is one transaction. */
@Injectable()
export class LeadPageRepository extends BaseRepository {
  constructor(
    private readonly prisma: PrismaService,
    context: TenantContext,
  ) {
    super(prisma, context);
  }

  /** A lead in one of the locations, else null (shown as not found). */
  findState(id: string, locationIds: string[]): Promise<LeadState | null> {
    return this.db.lead.findFirst({
      where: { id, storeId: { in: locationIds } },
      select: LEAD_STATE_SELECT,
    });
  }

  findDetail(id: string, locationIds: string[]): Promise<LeadDetailRow | null> {
    return this.db.lead.findFirst({
      where: { id, storeId: { in: locationIds } },
      select: leadDetailSelect(this.context.dealerId),
    });
  }

  findPeople(ids: string[]): Promise<MemberRow[]> {
    return ids.length
      ? this.prisma.user.findMany({
          where: { id: { in: ids } },
          select: memberSelect(this.context.dealerId),
        })
      : Promise.resolve([]);
  }

  async isActiveMember(userId: string): Promise<boolean> {
    const count = await this.db.membership.count({
      where: { userId, status: MembershipStatus.ACTIVE },
    });
    return count > 0;
  }

  /**
   * Saves only if nobody changed the lead since it was read (same updated_at), else 409. Log
   * entries get one millisecond each, so they keep their order.
   */
  async save(lead: LeadState, set: LeadChangeSet, actorId: string): Promise<void> {
    const { dealerId } = this.context;
    const { data, logs, extra } = set;
    const stamp = { dealerId, createdBy: actorId, updatedBy: actorId };
    const now = Date.now();
    await this.db.$transaction(async (tx) => {
      const { count } = await tx.lead.updateMany({
        where: { id: lead.id, updatedAt: lead.updatedAt },
        data: { ...data, updatedAt: new Date(now) },
      });
      if (!count) {
        throw new AppException(ERROR_CODE.INVALID_STATE, MESSAGES.DETAIL.LEAD_CHANGED);
      }
      const rows = logs.map((log, index) => ({
        ...log,
        leadId: lead.id,
        actorId,
        createdAt: new Date(now + index),
      }));
      await tx.leadLog.createMany({ data: rows });
      await tx.activity.createMany({ data: rows.flatMap((row) => toActivity(row, dealerId)) });
      for (const write of extra) {
        await write(tx, lead.id, stamp);
      }
      await saveSchedule(tx, lead.id, set, stamp);
    });
  }
}
