import { Body, Controller, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { MESSAGES, PERMISSION } from '@common/constants';
import { ApiResult } from '@common/types/api.types';
import { ApiDocs } from '@middleware/api-docs.decorator';
import { RequirePermission } from '@middleware/auth.decorators';
import { uuidPipe, ZodValidationPipe } from '@middleware/zod-validation.pipe';
import { AppointmentsService } from './appointments.service';
import {
  calendarSchema,
  createAppointmentSchema,
  updateAppointmentSchema,
} from './dto/schedule.dto';
import { SCHEDULE_API } from './schedule.constants';
import type { CalendarDto, CreateAppointmentDto, UpdateAppointmentDto } from './schedule.types';

const { ID, SUMMARY } = SCHEDULE_API;
const { SUCCESS } = MESSAGES;

/** Reception (showroom.manage) books and checks in too, without editing leads. */
@ApiTags(SCHEDULE_API.APPOINTMENTS_TAG)
@ApiBearerAuth()
@RequirePermission(PERMISSION.LEADS_UPDATE, PERMISSION.SHOWROOM_MANAGE)
@Controller()
export class AppointmentsController {
  constructor(private readonly appointmentsService: AppointmentsService) {}

  @Get(SCHEDULE_API.APPOINTMENTS)
  @RequirePermission(PERMISSION.LEADS_VIEW)
  @ApiDocs({ summary: SUMMARY.CALENDAR, query: calendarSchema })
  calendar(@Query(new ZodValidationPipe(calendarSchema)) query: CalendarDto) {
    return this.appointmentsService.calendar(query);
  }

  @Get(SCHEDULE_API.LEAD_APPOINTMENTS)
  @RequirePermission(PERMISSION.LEADS_VIEW)
  @ApiDocs({ summary: SUMMARY.LIST })
  list(@Param(ID, uuidPipe) id: string) {
    return this.appointmentsService.listOf(id);
  }

  @Post(SCHEDULE_API.LEAD_APPOINTMENTS)
  @ApiDocs({ summary: SUMMARY.CREATE, body: createAppointmentSchema })
  async create(
    @Param(ID, uuidPipe) id: string,
    @Body(new ZodValidationPipe(createAppointmentSchema)) dto: CreateAppointmentDto,
  ) {
    return new ApiResult(await this.appointmentsService.create(id, dto), SUCCESS.CREATED);
  }

  @Patch(SCHEDULE_API.APPOINTMENT)
  @ApiDocs({ summary: SUMMARY.UPDATE, body: updateAppointmentSchema })
  async update(
    @Param(ID, uuidPipe) id: string,
    @Body(new ZodValidationPipe(updateAppointmentSchema)) dto: UpdateAppointmentDto,
  ) {
    return new ApiResult(await this.appointmentsService.update(id, dto), SUCCESS.SAVED);
  }
}
