import { Injectable } from '@nestjs/common';
import { ERROR_CODE, MESSAGES, PERMISSION } from '@common/constants';
import { ApiResult } from '@common/types/api.types';
import { AppException } from '@common/utils/app.exception';
import { TenantContext } from '@middleware/tenant-context';
import { MailService } from '@modules/mail/mail.service';
import { RolesService } from '@modules/roles/roles.service';
import { InventoryService } from '../inventory/inventory.service';
import { LeadOptionsService } from '../lead-options/lead-options.service';
import type { NamedVehicle } from '../leads/leads.types';
import { LocationScopeService } from '../scope/location-scope.service';
import { editLead } from './lead-edit.util';
import { SHOWROOM_FIELDS } from './lead-page.constants';
import { LeadPageService } from './lead-page.service';
import type { LeadState, UpdatedLead, UpdateLeadDto } from './lead-page.types';
import { assertOpen, workLead } from './lead-work.util';

const invalid = (detail: string) => new AppException(ERROR_CODE.VALIDATION_FAILED, detail);

/**
 * PATCH /leads/:id: every change of the lead page in one call. Ids are checked first, then the
 * edit and the work are applied together and saved in one transaction with their log entries.
 */
@Injectable()
export class LeadUpdateService {
  constructor(
    private readonly leadPageService: LeadPageService,
    private readonly inventoryService: InventoryService,
    private readonly leadOptions: LeadOptionsService,
    private readonly locationScope: LocationScopeService,
    private readonly rolesService: RolesService,
    private readonly mailService: MailService,
    private readonly context: TenantContext,
  ) {}

  async update(id: string, dto: UpdateLeadDto): Promise<ApiResult<UpdatedLead>> {
    await this.assertAllowed(dto);
    if (dto.storeId && !(await this.locationScope.allowedIds()).includes(dto.storeId)) {
      throw new AppException(ERROR_CODE.FORBIDDEN, MESSAGES.DETAIL.LOCATION_NOT_ALLOWED);
    }
    const { financeAdvisorId, ownerId, bdcIds = [], requestedItems = [], appointment } = dto;
    await this.leadOptions.assertChoices({
      lead_source: dto.sourceId,
      lead_subsource: dto.subsourceId,
      campaign: dto.campaignId,
      purchase_type: dto.purchaseType,
    });
    const documents = await this.leadOptions.assertCodes(
      'document_type',
      requestedItems.map(({ documentType }) => documentType),
    );
    for (const userId of [financeAdvisorId, ownerId, appointment?.hostId, ...bdcIds]) {
      await this.leadPageService.assertMember(userId);
    }
    const vehicles = dto.vehicles && (await this.nameVehicles(dto.vehicles));
    const { originUserId, userId } = this.context.user;
    const context = { vehicles, actorId: originUserId ?? userId, documents };
    const { lead, detail, result } = await this.leadPageService.change(id, (state, changes) => {
      assertOpen(state, dto);
      editLead(state, dto, context, changes);
      return workLead(state, dto, changes, { documents, vehicles: vehicles ?? state.vehicles });
    });
    const emailSent = result.length ? await this.sendItems(lead, result) : null;
    const message =
      emailSent === null
        ? MESSAGES.SUCCESS.UPDATED
        : emailSent
          ? MESSAGES.SUCCESS.ITEMS_SENT
          : MESSAGES.SUCCESS.ITEMS_NOT_SENT;
    return new ApiResult({ ...detail, emailSent }, message);
  }

  /** Reception (showroom.manage) may only book, confirm and check in or out; the rest needs leads.update. */
  private async assertAllowed(dto: UpdateLeadDto): Promise<void> {
    if (Object.keys(dto).every((key) => SHOWROOM_FIELDS.includes(key))) {
      return;
    }
    const { roleId, platformRoleId } = this.context.user;
    for (const id of [roleId, platformRoleId]) {
      if (id && (await this.rolesService.hasPermission(id, PERMISSION.LEADS_UPDATE))) {
        return;
      }
    }
    throw new AppException(ERROR_CODE.FORBIDDEN);
  }

  /** One email lists the documents; false when the customer has no email or it did not go out. */
  private async sendItems(lead: LeadState, items: string[]): Promise<boolean> {
    const { email, firstName } = lead.customer;
    return (
      !!email &&
      this.mailService.sendItems({
        to: email,
        name: firstName,
        dealership: lead.tenant.name,
        items,
      })
    );
  }

  /** Every vehicle must be in the inventory; one primary at most, the first one when none is. */
  private async nameVehicles(
    vehicles: NonNullable<UpdateLeadDto['vehicles']>,
  ): Promise<NamedVehicle[]> {
    if (vehicles.filter(({ isPrimary }) => isPrimary).length > 1) {
      throw invalid(MESSAGES.DETAIL.ONE_PRIMARY_VEHICLE);
    }
    const names = await this.inventoryService.namesOf(
      vehicles.map(({ inventoryVehicleId }) => inventoryVehicleId),
    );
    const hasPrimary = vehicles.some(({ isPrimary }) => isPrimary);
    return vehicles.map(({ inventoryVehicleId, isPrimary }, index) => {
      const name = names.get(inventoryVehicleId);
      if (!name) {
        throw invalid(MESSAGES.DETAIL.VEHICLE_MISSING);
      }
      return { inventoryVehicleId, name, isPrimary: isPrimary || (!hasPrimary && index === 0) };
    });
  }
}
