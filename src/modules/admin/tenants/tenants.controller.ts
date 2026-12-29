import { Body, Controller, Get, HttpCode, Param, Patch, Post, Query, Req } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type { FastifyRequest } from 'fastify';
import { HTTP_STATUS, MESSAGES, PERMISSION } from '@common/constants';
import { ApiResult } from '@common/types/api.types';
import { ApiDocs } from '@middleware/api-docs.decorator';
import { RequirePermission } from '@middleware/auth.decorators';
import { uuidPipe, ZodValidationPipe } from '@middleware/zod-validation.pipe';
import { listTenantsSchema, tenantStatusSchema } from './dto/list-tenants.dto';
import { createTenantSchema, tenantSchema } from './dto/tenant.dto';
import { LogoService } from './logo.service';
import { TENANT_ACTION, TENANTS_API } from './tenants.constants';
import { TenantsService } from './tenants.service';
import type { CreateTenantDto, ListTenantsDto, TenantDto, TenantStatusDto } from './tenants.types';

const { SUCCESS } = MESSAGES;
const inviteMessage = (emailSent: boolean, sent: string): string =>
  emailSent ? sent : SUCCESS.INVITE_NOT_SENT;

@ApiTags(TENANTS_API.TAG)
@ApiBearerAuth()
@RequirePermission(PERMISSION.TENANTS_MANAGE)
@Controller(TENANTS_API.ROUTE)
export class TenantsController {
  constructor(
    private readonly tenantsService: TenantsService,
    private readonly logoService: LogoService,
  ) {}

  @Get()
  @RequirePermission(PERMISSION.TENANTS_VIEW)
  @ApiDocs({ summary: TENANTS_API.SUMMARY.LIST, query: listTenantsSchema })
  list(@Query(new ZodValidationPipe(listTenantsSchema)) query: ListTenantsDto) {
    return this.tenantsService.list(query);
  }

  @Get(TENANTS_API.STATS)
  @RequirePermission(PERMISSION.TENANTS_VIEW)
  @ApiDocs({ summary: TENANTS_API.SUMMARY.STATS })
  stats() {
    return this.tenantsService.stats();
  }

  @Get(TENANTS_API.BY_ID)
  @RequirePermission(PERMISSION.TENANTS_VIEW)
  @ApiDocs({ summary: TENANTS_API.SUMMARY.GET })
  get(@Param(TENANTS_API.ID, uuidPipe) id: string) {
    return this.tenantsService.get(id);
  }

  @Post()
  @ApiDocs({ summary: TENANTS_API.SUMMARY.CREATE, body: createTenantSchema })
  async create(@Body(new ZodValidationPipe(createTenantSchema)) dto: CreateTenantDto) {
    const created = await this.tenantsService.create(dto);
    return new ApiResult(created, inviteMessage(created.emailSent !== false, SUCCESS.CREATED));
  }

  @Post(TENANTS_API.LOGO)
  @ApiDocs({ summary: TENANTS_API.SUMMARY.LOGO })
  async uploadLogo(@Req() request: FastifyRequest) {
    const logoUrl = await this.logoService.save(request);
    return new ApiResult({ logoUrl }, SUCCESS.LOGO_UPLOADED);
  }

  @Patch(TENANTS_API.BY_ID)
  @ApiDocs({ summary: TENANTS_API.SUMMARY.UPDATE, body: tenantSchema })
  async update(
    @Param(TENANTS_API.ID, uuidPipe) id: string,
    @Body(new ZodValidationPipe(tenantSchema)) dto: TenantDto,
  ) {
    const { tenant, emailSent } = await this.tenantsService.update(id, dto);
    return new ApiResult(tenant, inviteMessage(emailSent !== false, SUCCESS.UPDATED));
  }

  @Patch(TENANTS_API.STATUS)
  @ApiDocs({ summary: TENANTS_API.SUMMARY.STATUS, body: tenantStatusSchema })
  async setStatus(
    @Param(TENANTS_API.ID, uuidPipe) id: string,
    @Body(new ZodValidationPipe(tenantStatusSchema)) { action }: TenantStatusDto,
  ) {
    if (action === TENANT_ACTION.DELETE) {
      await this.tenantsService.remove(id);
      return new ApiResult(null, SUCCESS.DELETED);
    }
    return new ApiResult(await this.tenantsService.setStatus(id, action), SUCCESS.UPDATED);
  }

  @Post(TENANTS_API.RESEND_INVITE)
  @HttpCode(HTTP_STATUS.OK)
  @ApiDocs({ summary: TENANTS_API.SUMMARY.RESEND_INVITE })
  async resendInvite(@Param(TENANTS_API.ID, uuidPipe) id: string) {
    const emailSent = await this.tenantsService.resendInvite(id);
    return new ApiResult({ emailSent }, inviteMessage(emailSent, SUCCESS.OWNER_INVITE_SENT));
  }
}
