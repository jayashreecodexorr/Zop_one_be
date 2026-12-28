import { Controller, Get } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { PERMISSION } from '@common/constants';
import { ApiDocs } from '@middleware/api-docs.decorator';
import { RequirePermission } from '@middleware/auth.decorators';
import { ROLES_API } from './roles.constants';
import { RolesService } from './roles.service';

@ApiTags(ROLES_API.TAG)
@ApiBearerAuth()
@Controller(ROLES_API.ROUTE)
export class RolesController {
  constructor(private readonly rolesService: RolesService) {}

  @Get()
  @RequirePermission(PERMISSION.ROLES_VIEW)
  @ApiDocs({ summary: ROLES_API.SUMMARY.LIST })
  list() {
    return this.rolesService.list();
  }
}
