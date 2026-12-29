import { Injectable } from '@nestjs/common';
import { ERROR_CODE, MESSAGES, PERMISSION } from '@common/constants';
import type { Permission } from '@common/types/request-user.types';
import { AppException } from '@common/utils/app.exception';
import { TenantContext } from '@middleware/tenant-context';
import { RolesService } from '@modules/roles/roles.service';
import type { UserSummary } from '../leads/leads.types';
import { toUserSummary } from '../leads/leads.util';
import { LocationScopeService } from '../scope/location-scope.service';
import { SYSTEM_NAME } from './records.constants';
import { RecordsRepository } from './records.repository';
import type { ActivityDto, ActivityItem, LeadRef, RecordType, Stamp } from './records.types';
import { invalid } from './records.util';

/** What every record of a lead needs: is the lead visible, who is asking, and what they may see. */
@Injectable()
export class RecordsService {
  constructor(
    private readonly recordsRepository: RecordsRepository,
    private readonly locationScope: LocationScopeService,
    private readonly rolesService: RolesService,
    private readonly context: TenantContext,
  ) {}

  /** A lead outside the user's locations is not found, and so is every record on it. */
  async lead(id: string): Promise<LeadRef> {
    const lead = await this.recordsRepository.findLead(id, await this.locationScope.allowedIds());
    if (!lead) {
      throw new AppException(ERROR_CODE.NOT_FOUND);
    }
    return lead;
  }

  /** In a linked account, changes are written on the name of the person who signed in. */
  get actorId(): string {
    const { originUserId, userId } = this.context.user;
    return originUserId ?? userId;
  }

  get stamp(): Stamp {
    return {
      dealerId: this.context.dealerId,
      createdBy: this.actorId,
      updatedBy: this.actorId,
    };
  }

  /** A super admin's view shows no private credit values, though it reads as the Owner otherwise. */
  async can(permission: Permission): Promise<boolean> {
    const { type, roleId } = this.context.user;
    if (type === 'view' && permission === PERMISSION.CREDIT_VIEW_SENSITIVE) {
      return false;
    }
    return this.rolesService.hasPermission(roleId, permission);
  }

  canSeeCredit(): Promise<boolean> {
    return this.can(PERMISSION.CREDIT_VIEW_SENSITIVE);
  }

  async assertCan(permission: Permission): Promise<void> {
    if (!(await this.can(permission))) {
      throw new AppException(ERROR_CODE.FORBIDDEN);
    }
  }

  async assertMembers(ids: (string | null | undefined)[]): Promise<void> {
    const wanted = [...new Set(ids.filter((id) => !!id))] as string[];
    if (wanted.length && (await this.recordsRepository.countMembers(wanted)) < wanted.length) {
      throw invalid(MESSAGES.DETAIL.ASSIGNEE_INVALID);
    }
  }

  /** Every linked record must be on the same lead; an id not given is fine. */
  async assertBelongs(
    recordType: RecordType,
    recordId: string | null | undefined,
    leadId: string,
  ): Promise<void> {
    if (recordId && !(await this.recordsRepository.belongs(recordType, recordId, leadId))) {
      throw invalid(MESSAGES.DETAIL.RECORD_MISSING);
    }
  }

  /** A linked file must be on one of these records. */
  async assertFile(fileId: string | null | undefined, recordIds: string[]): Promise<void> {
    if (fileId && !(await this.recordsRepository.hasFile(fileId, recordIds))) {
      throw invalid(MESSAGES.DETAIL.RECORD_MISSING);
    }
  }

  /** The name of each person, for "created by"; "System" when nobody made the row by hand. */
  async nameOf(ids: (string | null)[]): Promise<(id: string | null) => string> {
    const names = await this.recordsRepository.namesOf([
      ...new Set(ids.filter((id) => id !== null)),
    ]);
    return (id) => (id && names.get(id)) || SYSTEM_NAME;
  }

  /** People by id, with the role name as their title. */
  async peopleOf(ids: (string | null)[]): Promise<Map<string, UserSummary>> {
    const wanted = [...new Set(ids.filter((id) => id !== null))];
    const people = wanted.length ? await this.recordsRepository.peopleOf(wanted) : [];
    return new Map(people.map((person) => [person.id, toUserSummary(person)]));
  }

  async activity(leadId: string, filter: ActivityDto): Promise<ActivityItem[]> {
    await this.lead(leadId);
    return this.recordsRepository.activityOf(leadId, filter);
  }
}
