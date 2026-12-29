import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { MESSAGES, PERMISSION } from '@common/constants';
import { ApiResult } from '@common/types/api.types';
import { ApiDocs } from '@middleware/api-docs.decorator';
import { RequirePermission } from '@middleware/auth.decorators';
import { uuidPipe, ZodValidationPipe } from '@middleware/zod-validation.pipe';
import {
  completeTaskSchema,
  createTaskSchema,
  listTasksSchema,
  updateTaskSchema,
} from './dto/schedule.dto';
import { SCHEDULE_API } from './schedule.constants';
import type { CompleteTaskDto, CreateTaskDto, ListTasksDto, UpdateTaskDto } from './schedule.types';
import { TasksService } from './tasks.service';

const { ID, SUMMARY } = SCHEDULE_API;
const { SUCCESS } = MESSAGES;

@ApiTags(SCHEDULE_API.TASKS_TAG)
@ApiBearerAuth()
@RequirePermission(PERMISSION.LEADS_UPDATE)
@Controller(SCHEDULE_API.TASKS)
export class TasksController {
  constructor(private readonly tasksService: TasksService) {}

  @Get()
  @RequirePermission(PERMISSION.LEADS_VIEW)
  @ApiDocs({ summary: SUMMARY.TASKS, query: listTasksSchema })
  list(@Query(new ZodValidationPipe(listTasksSchema)) query: ListTasksDto) {
    return this.tasksService.list(query);
  }

  @Post()
  @ApiDocs({ summary: SUMMARY.TASK_CREATE, body: createTaskSchema })
  async create(@Body(new ZodValidationPipe(createTaskSchema)) dto: CreateTaskDto) {
    return new ApiResult(await this.tasksService.create(dto), SUCCESS.CREATED);
  }

  @Patch(SCHEDULE_API.TASK)
  @ApiDocs({ summary: SUMMARY.TASK_UPDATE, body: updateTaskSchema })
  async update(
    @Param(ID, uuidPipe) id: string,
    @Body(new ZodValidationPipe(updateTaskSchema)) dto: UpdateTaskDto,
  ) {
    return new ApiResult(await this.tasksService.update(id, dto), SUCCESS.SAVED);
  }

  @Post(SCHEDULE_API.COMPLETE)
  @HttpCode(HttpStatus.OK)
  @ApiDocs({ summary: SUMMARY.TASK_COMPLETE, body: completeTaskSchema })
  async complete(
    @Param(ID, uuidPipe) id: string,
    @Body(new ZodValidationPipe(completeTaskSchema)) dto: CompleteTaskDto,
  ) {
    return new ApiResult(await this.tasksService.complete(id, dto), SUCCESS.SAVED);
  }
}
