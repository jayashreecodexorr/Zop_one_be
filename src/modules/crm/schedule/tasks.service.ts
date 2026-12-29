import { Injectable } from '@nestjs/common';
import { ERROR_CODE, LIMITS, MESSAGES, PERMISSION } from '@common/constants';
import type { DayRange } from '@common/types/date.types';
import { AppException } from '@common/utils/app.exception';
import { dayRange } from '@common/utils/date.util';
import { APP_CONFIG } from '@config/app.config';
import { RecordsService } from '../records/records.service';
import { refuse } from '../records/records.util';
import { LocationScopeService } from '../scope/location-scope.service';
import { OPEN_TASKS, SCHEDULE_LIMITS } from './schedule.constants';
import type {
  CompleteTaskDto,
  CreateTaskDto,
  ListTasksDto,
  TaskItem,
  TaskList,
  TaskRow,
  TaskScope,
  UpdateTaskDto,
} from './schedule.types';
import { groupOf, toTaskItem } from './schedule.util';
import { TasksRepository } from './tasks.repository';

const PERCENT = 100;

/** Monday of the week, from the start of today. */
const weekStart = ({ start }: DayRange): Date => {
  const { WEEK_DAYS } = SCHEDULE_LIMITS;
  const sinceMonday = (new Date(start).getUTCDay() + WEEK_DAYS - 1) % WEEK_DAYS;
  return new Date(start.getTime() - sinceMonday * LIMITS.DAY_MS);
};

@Injectable()
export class TasksService {
  constructor(
    private readonly tasksRepository: TasksRepository,
    private readonly recordsService: RecordsService,
    private readonly locationScope: LocationScopeService,
  ) {}

  async list(dto: ListTasksDto): Promise<TaskList> {
    const now = new Date();
    const today = dayRange(now, APP_CONFIG.timeZone);
    if (dto.leadId) {
      await this.recordsService.lead(dto.leadId);
      const groups = await this.group(await this.tasksRepository.ofLead(dto.leadId), now, today);
      return { groups, tabs: { mine: 0, team: null }, completedThisWeek: 0, onTimeRate: null };
    }
    const canViewTeam = await this.recordsService.can(PERMISSION.LEADS_VIEW_ALL);
    if (dto.view === 'team' && !canViewTeam) {
      throw new AppException(ERROR_CODE.FORBIDDEN);
    }
    const locationIds = await this.locationScope.resolve(dto.storeId);
    const mine = { locationIds, assignedTo: this.recordsService.actorId };
    const scope = dto.view === 'mine' ? mine : { locationIds, assignedTo: dto.assignedTo };
    const [rows, mineCount, teamCount, stats] = await Promise.all([
      this.tasksRepository.list(scope, dto.taskType, today.start),
      this.tasksRepository.countOpen(mine),
      canViewTeam ? this.tasksRepository.countOpen({ locationIds }) : null,
      this.weekStats(scope, weekStart(today)),
    ]);
    const shown = rows.filter((row) => {
      const group = groupOf(row, now, today);
      return !dto.due || group === dto.due || group === 'done';
    });
    const groups = await this.group(shown, now, today);
    return { groups, tabs: { mine: mineCount, team: teamCount }, ...stats };
  }

  async create(dto: CreateTaskDto): Promise<TaskItem> {
    const lead = await this.recordsService.lead(dto.leadId);
    await this.recordsService.assertMembers([dto.assignedTo]);
    const assignedTo = dto.assignedTo ?? lead.ownerId ?? this.recordsService.actorId;
    const { stamp } = this.recordsService;
    return this.one(await this.tasksRepository.create({ ...dto, assignedTo }, stamp));
  }

  /** A finished task only opens again. */
  async update(id: string, dto: UpdateTaskDto): Promise<TaskItem> {
    const row = await this.row(id);
    if (!OPEN_TASKS.includes(row.status) && dto.status !== 'open') {
      throw refuse(MESSAGES.DETAIL.TASK_FINAL);
    }
    await this.recordsService.assertMembers([dto.assignedTo]);
    await this.tasksRepository.update(row, dto, this.recordsService.stamp);
    return this.one(id);
  }

  async complete(id: string, { next }: CompleteTaskDto): Promise<TaskItem> {
    const row = await this.row(id);
    if (!OPEN_TASKS.includes(row.status)) {
      throw refuse(MESSAGES.DETAIL.TASK_FINAL);
    }
    const following = next && {
      leadId: row.leadId,
      ...next,
      assignedTo: row.assignedTo ?? this.recordsService.actorId,
    };
    const { stamp } = this.recordsService;
    await this.tasksRepository.update(row, { status: 'completed' }, stamp, following ?? undefined);
    return this.one(id);
  }

  private async weekStats(scope: TaskScope, since: Date) {
    const done = await this.tasksRepository.doneSince(scope, since);
    const inTime = done.filter(({ completedAt, dueAt }) => completedAt && completedAt <= dueAt);
    const rate = Math.round((inTime.length / Math.max(done.length, 1)) * PERCENT);
    return { completedThisWeek: done.length, onTimeRate: done.length ? rate : null };
  }

  private async group(rows: TaskRow[], now: Date, today: DayRange): Promise<TaskList['groups']> {
    const people = await this.recordsService.peopleOf(rows.map(({ assignedTo }) => assignedTo));
    const groups: TaskList['groups'] = { overdue: [], today: [], upcoming: [], done: [] };
    for (const row of rows) {
      groups[groupOf(row, now, today)].push(toTaskItem(row, people, now));
    }
    return groups;
  }

  private async row(id: string): Promise<TaskRow> {
    const row = await this.tasksRepository.find(id);
    if (!row) {
      throw new AppException(ERROR_CODE.NOT_FOUND);
    }
    await this.recordsService.lead(row.leadId);
    return row;
  }

  private async one(id: string): Promise<TaskItem> {
    const row = await this.row(id);
    const people = await this.recordsService.peopleOf([row.assignedTo]);
    return toTaskItem(row, people, new Date());
  }
}
