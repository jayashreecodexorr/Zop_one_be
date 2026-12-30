import { Module } from '@nestjs/common';
import { APP_FILTER, APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { MongoModule } from '@database/mongo.module';
import { PrismaModule } from '@database/prisma.module';
import { AuthGuard } from '@middleware/auth.guard';
import { HttpExceptionFilter } from '@middleware/http-exception.filter';
import { PermissionGuard } from '@middleware/permission.guard';
import { ReadOnlyGuard } from '@middleware/read-only.guard';
import { ResponseInterceptor } from '@middleware/response.interceptor';
import { AuditModule } from '@modules/audit/audit.module';
import { PlatformUsersModule } from '@modules/admin/platform-users/platform-users.module';
import { TenantsModule } from '@modules/admin/tenants/tenants.module';
import { ViewSessionsModule } from '@modules/admin/view-sessions/view-sessions.module';
import { AuthModule } from '@modules/auth/auth.module';
import { CitiesModule } from '@modules/cities/cities.module';
import { CustomersModule } from '@modules/crm/customers/customers.module';
import { InventoryModule } from '@modules/crm/inventory/inventory.module';
import { LeadsModule } from '@modules/crm/leads/leads.module';
import { ImportsModule } from '@modules/crm/imports/imports.module';
import { LeadOptionsModule } from '@modules/crm/lead-options/lead-options.module';
import { LeadPageModule } from '@modules/crm/lead-page/lead-page.module';
import { RecordsModule } from '@modules/crm/records/records.module';
import { NotesModule } from '@modules/crm/notes/notes.module';
import { ReceiptsModule } from '@modules/crm/receipts/receipts.module';
import { CreditModule } from '@modules/crm/credit/credit.module';
import { AppraisalsModule } from '@modules/crm/appraisals/appraisals.module';
import { WorksheetsModule } from '@modules/crm/worksheets/worksheets.module';
import { InterestsModule } from '@modules/crm/interests/interests.module';
import { ScheduleModule } from '@modules/crm/schedule/schedule.module';
import { CommunicationsModule } from '@modules/crm/communications/communications.module';
import { LeadRecordsModule } from '@modules/crm/lead-records/lead-records.module';
import { LeadSummaryModule } from '@modules/crm/lead-summary/lead-summary.module';
import { OpportunitiesModule } from '@modules/crm/opportunities/opportunities.module';
import { TeamModule } from '@modules/team/team.module';
import { MailModule } from '@modules/mail/mail.module';
import { ApiKeysModule } from '@modules/partner/api-keys/api-keys.module';
import { InvitationsModule } from '@modules/invitations/invitations.module';
import { InventorySourcesModule } from '@modules/partner/sources/inventory-sources.module';
import { PartnerModule } from '@modules/partner/partner.module';
import { RolesModule } from '@modules/roles/roles.module';
import { WorkspaceModule } from '@modules/workspace/workspace.module';

@Module({
  imports: [
    PrismaModule,
    MongoModule,
    AuditModule,
    MailModule,
    RolesModule,
    AuthModule,
    InvitationsModule,
    WorkspaceModule,
    CitiesModule,
    TenantsModule,
    PlatformUsersModule,
    ViewSessionsModule,
    CustomersModule,
    InventoryModule,
    LeadsModule,
    ImportsModule,
    LeadOptionsModule,
    LeadPageModule,
    RecordsModule,
    NotesModule,
    ReceiptsModule,
    CreditModule,
    AppraisalsModule,
    WorksheetsModule,
    InterestsModule,
    ScheduleModule,
    CommunicationsModule,
    LeadRecordsModule,
    LeadSummaryModule,
    OpportunitiesModule,
    TeamModule,
    ApiKeysModule,
    PartnerModule,
    InventorySourcesModule,
  ],
  providers: [
    // Guards run in this order
    { provide: APP_GUARD, useClass: AuthGuard },
    { provide: APP_GUARD, useClass: PermissionGuard },
    { provide: APP_GUARD, useClass: ReadOnlyGuard },
    { provide: APP_FILTER, useClass: HttpExceptionFilter },
    { provide: APP_INTERCEPTOR, useClass: ResponseInterceptor },
  ],
})
export class AppModule {}
