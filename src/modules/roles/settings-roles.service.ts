import { Injectable } from '@nestjs/common';
import { ERROR_CODE, MESSAGES } from '@common/constants';
import { AppException } from '@common/utils/app.exception';
import { TenantContext } from '@middleware/tenant-context';
import { AUDIT_ACTION, AUDIT_ENTITY } from '@modules/audit/audit.constants';
import { AuditService } from '@modules/audit/audit.service';
import type { AuditAction } from '@modules/audit/audit.types';
import { RolesService } from './roles.service';
import type { SettingsRole, SettingsRoleDto, TenantRoleRow } from './roles.types';
import { SettingsRolesRepository } from './settings-roles.repository';

const toSettingsRole = ({
  id,
  name,
  isSystem,
  isLocked,
  permissions,
}: TenantRoleRow): SettingsRole => ({
  id,
  name,
  isCustom: !isSystem,
  isLocked,
  permissions,
});

const sameName = (a: string, b: string): boolean => a.toLowerCase() === b.toLowerCase();

/** The roles of My team. A default role is shared until a dealership edits it; then it has its own copy. */
@Injectable()
export class SettingsRolesService {
  constructor(
    private readonly settingsRolesRepository: SettingsRolesRepository,
    private readonly rolesService: RolesService,
    private readonly auditService: AuditService,
    private readonly context: TenantContext,
  ) {}

  /** The dealership's roles: its copy of a default role hides the shared one. */
  async rows(): Promise<TenantRoleRow[]> {
    const rows = await this.settingsRolesRepository.listFor(this.context.dealerId);
    const copied = new Set(
      rows.filter((row) => row.dealerId && row.isSystem).map(({ key }) => key),
    );
    return rows.filter((row) => row.dealerId || !copied.has(row.key));
  }

  async list(): Promise<SettingsRole[]> {
    return (await this.rows()).map(toSettingsRole);
  }

  async create(dto: SettingsRoleDto): Promise<SettingsRole> {
    await this.assertNameFree(dto.name);
    const role = await this.settingsRolesRepository.create(this.context.dealerId, dto);
    await this.audit(AUDIT_ACTION.CREATE, role);
    return toSettingsRole(role);
  }

  async update(id: string, dto: SettingsRoleDto): Promise<SettingsRole> {
    const role = (await this.rows()).find((row) => row.id === id);
    if (!role) {
      throw new AppException(ERROR_CODE.NOT_FOUND);
    }
    if (role.isLocked) {
      throw new AppException(ERROR_CODE.INVALID_STATE, MESSAGES.DETAIL.ROLE_LOCKED);
    }
    await this.assertNameFree(dto.name, id);
    const saved = role.dealerId
      ? await this.settingsRolesRepository.update(id, dto)
      : await this.settingsRolesRepository.copyFor(this.context.dealerId, role, dto);
    this.rolesService.forget(id);
    await this.audit(AUDIT_ACTION.UPDATE, saved, toSettingsRole(role));
    return toSettingsRole(saved);
  }

  private async assertNameFree(name: string, exceptId?: string): Promise<void> {
    const rows = await this.rows();
    if (rows.some((row) => row.id !== exceptId && sameName(row.name, name))) {
      throw new AppException(ERROR_CODE.ALREADY_EXISTS, MESSAGES.DETAIL.ROLE_NAME_USED);
    }
  }

  private audit(action: AuditAction, role: TenantRoleRow, before?: SettingsRole): Promise<void> {
    return this.auditService.record({
      action,
      entity: AUDIT_ENTITY.ROLE,
      entityId: role.id,
      dealerId: this.context.dealerId,
      after: { ...toSettingsRole(role) },
      before: before && { ...before },
    });
  }
}
