import { Injectable } from '@nestjs/common';
import { MembershipStatus } from '@prisma/client';
import { BaseRepository } from '@database/base.repository';
import { PrismaService } from '@database/prisma.service';
import { TenantContext } from '@middleware/tenant-context';
import { memberSelect, type MemberRow } from '../leads/leads.types';
import {
  LEAD_REF_SELECT,
  type ActivityDto,
  type ActivityItem,
  type LeadRef,
  type RecordType,
} from './records.types';
import { SYSTEM_NAME } from './records.constants';

@Injectable()
export class RecordsRepository extends BaseRepository {
  constructor(
    private readonly prisma: PrismaService,
    context: TenantContext,
  ) {
    super(prisma, context);
  }

  findLead(id: string, locationIds: string[]): Promise<LeadRef | null> {
    return this.db.lead.findFirst({
      where: { id, storeId: { in: locationIds } },
      select: LEAD_REF_SELECT,
    });
  }

  async namesOf(ids: string[]): Promise<Map<string, string>> {
    const users = ids.length
      ? await this.prisma.user.findMany({
          where: { id: { in: ids } },
          select: { id: true, name: true },
        })
      : [];
    return new Map(users.map(({ id, name }) => [id, name]));
  }

  /** People with their role in this dealership. */
  peopleOf(ids: string[]): Promise<MemberRow[]> {
    return this.prisma.user.findMany({
      where: { id: { in: ids } },
      select: memberSelect(this.context.dealerId),
    });
  }

  async countMembers(userIds: string[]): Promise<number> {
    return this.db.membership.count({
      where: { userId: { in: userIds }, status: MembershipStatus.ACTIVE },
    });
  }

  async hasFile(id: string, recordIds: string[]): Promise<boolean> {
    const where = { id, recordId: { in: recordIds }, deletedAt: null };
    return (await this.db.attachment.count({ where })) > 0;
  }

  /** True when the record exists and is part of the lead. */
  async belongs(recordType: RecordType, id: string, leadId: string): Promise<boolean> {
    const own = { where: { id, leadId } };
    const counts: Record<RecordType, () => Promise<number>> = {
      lead: () => Promise.resolve(id === leadId ? 1 : 0),
      applicant: () => this.db.applicant.count({ where: { id, application: { leadId } } }),
      credit_application: () => this.db.creditApplication.count(own),
      appraisal: () => this.db.appraisal.count(own),
      appraisal_lien: () => this.db.appraisalLien.count({ where: { id, appraisal: { leadId } } }),
      vehicle_interest: () => this.db.leadVehicle.count(own),
      worksheet_version: () =>
        this.db.worksheetVersion.count({ where: { id, worksheet: { leadId } } }),
      test_drive: () => this.db.testDrive.count(own),
      communication: () => this.db.communication.count(own),
      receipt: () => this.db.receipt.count(own),
    };
    return (await counts[recordType]()) > 0;
  }

  async activityOf(
    leadId: string,
    { limit, recordType, recordId }: ActivityDto,
  ): Promise<ActivityItem[]> {
    const rows = await this.db.activity.findMany({
      where: { leadId, recordType, recordId },
      orderBy: [{ occurredAt: 'desc' }, { id: 'desc' }],
      take: limit,
    });
    const names = await this.namesOf(rows.flatMap(({ actorId }) => actorId ?? []));
    return rows.map(({ actorId, ...row }) => ({
      id: row.id,
      recordType: row.recordType,
      recordId: row.recordId,
      eventCode: row.eventCode,
      occurredAt: row.occurredAt,
      actor: (actorId && names.get(actorId)) ?? SYSTEM_NAME,
      summary: row.summary,
      changes: row.changes,
    }));
  }
}
