import { Injectable } from '@nestjs/common';
import { LeadLogType, MembershipStatus } from '@prisma/client';
import { BaseRepository } from '@database/base.repository';
import { PrismaService } from '@database/prisma.service';
import { TenantContext } from '@middleware/tenant-context';
import type { NewInvite } from '@modules/invitations/invitations.types';
import { replaceInvites } from '@modules/invitations/invitations.util';
import { onTeam, teamOf } from '../crm/leads/lead-people.util';
import { OPEN_LEAD_STATUSES } from '../crm/customers/customers.constants';
import { MEMBER_SELECT, type MemberRow, type MovedLead, type NewMember } from './team.types';

const OPEN = { in: [...OPEN_LEAD_STATUSES] };

/** Memberships and leads go through this.db; team links and lead logs are not tenant tables. */
@Injectable()
export class TeamRepository extends BaseRepository {
  constructor(
    private readonly prisma: PrismaService,
    context: TenantContext,
  ) {
    super(prisma, context);
  }

  listMembers(): Promise<MemberRow[]> {
    return this.db.membership.findMany({
      select: MEMBER_SELECT,
      orderBy: { user: { name: 'asc' } },
    });
  }

  findMember(userId: string): Promise<MemberRow | null> {
    return this.db.membership.findFirst({ where: { userId }, select: MEMBER_SELECT });
  }

  /** Open leads each member works on, by user id. */
  async openLeadCounts(): Promise<Map<string, number>> {
    const rows = await this.db.lead.groupBy({
      by: ['ownerId', 'bdcIds'],
      where: { statusCode: OPEN },
      _count: { _all: true },
    });
    const counts = new Map<string, number>();
    for (const { _count: count, ...people } of rows) {
      teamOf(people).forEach((id) => counts.set(id, (counts.get(id) ?? 0) + count._all));
    }
    return counts;
  }

  openLeadCount(userId: string): Promise<number> {
    return this.db.lead.count({ where: { ...onTeam(userId), statusCode: OPEN } });
  }

  async tenantName(): Promise<string> {
    const tenant = await this.prisma.tenant.findUnique({
      where: { id: this.context.dealerId },
      select: { name: true },
    });
    return tenant?.name ?? '';
  }

  async countTeams(teamIds: string[]): Promise<number> {
    return teamIds.length ? this.db.team.count({ where: { id: { in: teamIds } } }) : 0;
  }

  /** Membership ids of these users that are active or invited here. */
  async liveMembershipIds(userIds: string[]): Promise<string[]> {
    const rows = await this.db.membership.findMany({
      where: {
        userId: { in: userIds },
        status: { in: [MembershipStatus.ACTIVE, MembershipStatus.INVITED] },
      },
      select: { id: true },
    });
    return rows.map(({ id }) => id);
  }

  /** Null when the email is already a member here. A known email keeps its login and password. */
  createMember({ dto, invite }: NewMember): Promise<MemberRow | null> {
    const { dealerId } = this.context;
    const { name, email, roleId, teamIds } = dto;
    return this.prisma.$transaction(async (tx) => {
      const taken = await tx.membership.findFirst({
        where: { dealerId, user: { email } },
        select: { id: true },
      });
      if (taken) {
        return null;
      }
      return tx.membership.create({
        data: {
          tenant: { connect: { id: dealerId } },
          role: { connect: { id: roleId } },
          status: MembershipStatus.INVITED,
          allLocations: true,
          user: { connectOrCreate: { where: { email }, create: { email, name } } },
          invitations: { create: invite },
          teams: { create: teamIds.map((teamId) => ({ teamId })) },
        },
        select: MEMBER_SELECT,
      });
    });
  }

  /** A new role and or a new list of teams, in one transaction. */
  update(
    id: string,
    roleId: string | undefined,
    teamIds: string[] | undefined,
  ): Promise<MemberRow> {
    return this.prisma.$transaction(async (tx) => {
      if (teamIds) {
        await tx.teamMember.deleteMany({ where: { membershipId: id } });
        await tx.teamMember.createMany({
          data: teamIds.map((teamId) => ({ teamId, membershipId: id })),
        });
      }
      return tx.membership.update({
        where: { id, dealerId: this.context.dealerId },
        data: roleId ? { roleId } : {},
        select: MEMBER_SELECT,
      });
    });
  }

  setStatus(id: string, status: MembershipStatus): Promise<MemberRow> {
    return this.db.membership.update({ where: { id }, data: { status }, select: MEMBER_SELECT });
  }

  replaceInvite(id: string, invite: NewInvite): Promise<MemberRow> {
    return this.db.membership.update({
      where: { id },
      data: { invitations: replaceInvites(invite) },
      select: MEMBER_SELECT,
    });
  }

  /** Removes the membership (its invite and team links go with it), and the user when nothing else is left. */
  async cancel(id: string, userId: string): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      await tx.membership.delete({ where: { id, dealerId: this.context.dealerId } });
      await tx.user.deleteMany({
        where: { id: userId, passwordHash: null, memberships: { none: {} } },
      });
    });
  }

  openLeadsOf(userId: string): Promise<MovedLead[]> {
    return this.db.lead.findMany({
      where: { ...onTeam(userId), statusCode: OPEN },
      select: { id: true, ownerId: true, bdcIds: true },
    });
  }

  /** Saves the new teams, one query per team; each lead gets an assigned log entry with it. */
  async moveLeads(leads: MovedLead[], actorId: string): Promise<void> {
    const { dealerId } = this.context;
    const teams = Map.groupBy(leads, ({ ownerId, bdcIds }) => [ownerId, ...bdcIds].join());
    await this.prisma.$transaction(async (tx) => {
      for (const moved of teams.values()) {
        const { ownerId = null, bdcIds = [] } = moved[0] ?? {};
        await tx.lead.updateMany({
          where: { id: { in: moved.map(({ id }) => id) }, dealerId },
          data: { ownerId, bdcIds, updatedBy: actorId },
        });
      }
      await tx.leadLog.createMany({
        data: leads.map((lead) => ({
          leadId: lead.id,
          actorId,
          type: LeadLogType.assigned,
          assigneeIds: teamOf(lead),
        })),
      });
    });
  }
}
