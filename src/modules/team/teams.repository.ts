import { Injectable } from '@nestjs/common';
import { BaseRepository } from '@database/base.repository';
import { PrismaService } from '@database/prisma.service';
import { TenantContext } from '@middleware/tenant-context';
import { TEAM_SELECT, type TeamDto, type TeamItem } from './team.types';

/** Teams go through this.db; their member links are written in the same transaction. */
@Injectable()
export class TeamsRepository extends BaseRepository {
  constructor(
    private readonly prisma: PrismaService,
    context: TenantContext,
  ) {
    super(prisma, context);
  }

  list(): Promise<TeamItem[]> {
    return this.db.team.findMany({ select: TEAM_SELECT, orderBy: { name: 'asc' } });
  }

  exists(id: string): Promise<boolean> {
    return this.db.team.count({ where: { id } }).then((count) => count > 0);
  }

  /** Same name without case, another team than exceptId. */
  async isNameTaken(name: string, exceptId?: string): Promise<boolean> {
    const count = await this.db.team.count({
      where: {
        name: { equals: name, mode: 'insensitive' },
        ...(exceptId && { id: { not: exceptId } }),
      },
    });
    return count > 0;
  }

  /** Creates the team or, with an id, replaces its name, lead and members. */
  save({ name, leadUserId }: TeamDto, membershipIds: string[], id?: string): Promise<TeamItem> {
    const { dealerId } = this.context;
    return this.prisma.$transaction(async (tx) => {
      const team = id
        ? await tx.team.update({
            where: { id, dealerId },
            data: { name, leadUserId },
            select: TEAM_SELECT,
          })
        : await tx.team.create({ data: { dealerId, name, leadUserId }, select: TEAM_SELECT });
      await tx.teamMember.deleteMany({ where: { teamId: team.id } });
      await tx.teamMember.createMany({
        data: membershipIds.map((membershipId) => ({ teamId: team.id, membershipId })),
      });
      return team;
    });
  }
}
