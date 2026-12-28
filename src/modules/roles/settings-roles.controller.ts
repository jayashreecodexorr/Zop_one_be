import { Body, Controller, Get, HttpCode, Param, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { HTTP_STATUS, MESSAGES, PERMISSION } from '@common/constants';
import { ApiResult } from '@common/types/api.types';
import { ApiDocs } from '@middleware/api-docs.decorator';
import { RequirePermission } from '@middleware/auth.decorators';
import { uuidPipe, ZodValidationPipe } from '@middleware/zod-validation.pipe';
import { settingsRoleSchema } from './dto/settings-role.dto';
import { SETTINGS_ROLES_API } from './roles.constants';
import type { SettingsRoleDto } from './roles.types';
import { SettingsRolesService } from './settings-roles.service';

const { SUMMARY } = SETTINGS_ROLES_API;

@ApiTags(SETTINGS_ROLES_API.TAG)
@ApiBearerAuth()
@RequirePermission(PERMISSION.ROLES_MANAGE)
@Controller(SETTINGS_ROLES_API.ROUTE)
export class SettingsRolesController {
  constructor(private readonly settingsRolesService: SettingsRolesService) {}

  @Get()
  @ApiDocs({ summary: SUMMARY.LIST })
  list() {
    return this.settingsRolesService.list();
  }

  @Post()
  @HttpCode(HTTP_STATUS.CREATED)
  @ApiDocs({ summary: SUMMARY.CREATE, body: settingsRoleSchema })
  async create(@Body(new ZodValidationPipe(settingsRoleSchema)) dto: SettingsRoleDto) {
    return new ApiResult(await this.settingsRolesService.create(dto), MESSAGES.SUCCESS.ROLE_ADDED);
  }

  @Patch(SETTINGS_ROLES_API.BY_ID)
  @ApiDocs({ summary: SUMMARY.UPDATE, body: settingsRoleSchema })
  async update(
    @Param(SETTINGS_ROLES_API.ID, uuidPipe) id: string,
    @Body(new ZodValidationPipe(settingsRoleSchema)) dto: SettingsRoleDto,
  ) {
    return new ApiResult(
      await this.settingsRolesService.update(id, dto),
      MESSAGES.SUCCESS.ROLE_SAVED,
    );
  }
}
