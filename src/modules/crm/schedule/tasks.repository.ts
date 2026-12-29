import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import type { TenantTx } from '@common/types/repository.types';
import { omitKeys } from '@common/utils/object.util';
import { BaseRepository } from '@database/base.repository';
import type { Stamp } from '../records/records.types';
import { assertSaved, logActivity } from '../records/records.util';
import { OPEN_TASKS } from './schedule.constants';
import { syncSchedule } from './schedule-sync.util';
import {
  TASK_INCLUDE,
  type CreateTaskDto,
  type TaskRow,
  type TaskScope,
  type UpdateTaskDto,
} from './schedule.types';

const OPEN = { in: [...OPEN_TASKS] };

@Injectable()
export class TasksRepository extends BaseRepository {
  private scoped({ locationIds, assignedTo }: TaskScope): Prisma.TaskWhereInput {
    return {
      ...(assignedTo ? { assignedTo } : {}),
      lead: { storeId: { in: locationIds }, deletedAt: null },
    };
  }

  /** Open tasks, and the ones done since the given time. */
  list(scope: TaskScope, taskType: string | undefined, doneSince: Date): Promise<TaskRow[]> {
    return this.db.task.findMany({
      where: {
        AND: [
          this.scoped(scope),
          taskType ? { taskType } : {},
          { OR: [{ status: OPEN }, { status: 'completed', completedAt: { gte: doneSince } }] },
        ],
      },
      include: TASK_INCLUDE,
      orderBy: [{ dueAt: 'asc' }, { id: 'asc' }],
    });
  }

  ofLead(leadId: string): Promise<TaskRow[]> {
    return this.db.task.findMany({
      where: { leadId, status: { not: 'cancelled' } },
      include: TASK_INCLUDE,
      orderBy: [{ dueAt: 'asc' }, { id: 'asc' }],
    });
  }

  find(id: string): Promise<TaskRow | null> {
    return this.db.task.findFirst({ where: { id }, include: TASK_INCLUDE });
  }

  countOpen(scope: TaskScope): Promise<number> {
    return this.db.task.count({ where: { ...this.scoped(scope), status: OPEN } });
  }

  doneSince(scope: TaskScope, since: Date) {
    return this.db.task.findMany({
      where: { ...this.scoped(scope), status: 'completed', completedAt: { gte: since } },
      select: { dueAt: true, completedAt: true },
    });
  }

  create(dto: CreateTaskDto, stamp: Stamp): Promise<string> {
    return this.db.$transaction(async (tx) => {
      const { id } = await this.add(tx, dto, stamp);
      await syncSchedule(tx, dto.leadId);
      return id;
    });
  }

  /** The change, and with it the next task of the customer when one is given. */
  update(row: TaskRow, dto: UpdateTaskDto, stamp: Stamp, next?: CreateTaskDto): Promise<void> {
    return this.db.$transaction(async (tx) => {
      const isDone = dto.status === 'completed';
      const { count } = await tx.task.updateMany({
        where: { id: row.id, rowVersion: dto.rowVersion ?? row.rowVersion },
        data: {
          ...omitKeys(dto, 'rowVersion'),
          ...(dto.status ? { completedAt: isDone ? new Date() : null } : {}),
          updatedBy: stamp.updatedBy,
          rowVersion: { increment: 1 },
        },
      });
      assertSaved(count);
      const eventCode = isDone ? 'task_completed' : 'task_changed';
      await this.log(tx, row, stamp, eventCode, {
        status: [row.status, dto.status ?? row.status],
        dueAt: [row.dueAt.toISOString(), (dto.dueAt ?? row.dueAt).toISOString()],
      });
      if (next) {
        await this.add(tx, next, stamp);
      }
      await syncSchedule(tx, row.leadId);
    });
  }

  private async add(tx: TenantTx, dto: CreateTaskDto, stamp: Stamp) {
    const row = await tx.task.create({ data: { ...stamp, ...dto } });
    await this.log(tx, row, stamp, 'task_added');
    return row;
  }

  private log(
    tx: TenantTx,
    { id, leadId, title }: Pick<TaskRow, 'id' | 'leadId' | 'title'>,
    { dealerId, updatedBy }: Stamp,
    eventCode: string,
    changes?: Record<string, string[]>,
  ): Promise<unknown> {
    return logActivity(tx, {
      dealerId,
      actorId: updatedBy,
      leadId,
      recordType: 'task',
      recordId: id,
      eventCode,
      summary: `Task: ${title}`,
      changes,
    });
  }
}
