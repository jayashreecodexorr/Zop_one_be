import { Injectable } from '@nestjs/common';
import { ERROR_CODE, MESSAGES } from '@common/constants';
import { AppException } from '@common/utils/app.exception';
import { TenantContext } from '@middleware/tenant-context';
import { InventoryService } from '../inventory/inventory.service';
import { toUserSummary } from '../leads/leads.util';
import { JourneyService } from '../journey/journey.service';
import { LeadOptionsService } from '../lead-options/lead-options.service';
import { LocationScopeService } from '../scope/location-scope.service';
import { LeadChanges } from './lead-change.util';
import { toLeadDetail } from './lead-detail.util';
import { isEmptySet } from './lead-save.util';
import { LeadPageRepository } from './lead-page.repository';
import type { LeadDetail } from './lead-detail.types';
import type { ChangeResult, LeadMutation, LeadState } from './lead-page.types';

/**
 * The lead page: reads a lead, and runs every change the same way — check access and state, apply,
 * save with its log entries, answer with the fresh lead.
 */
@Injectable()
export class LeadPageService {
  constructor(
    private readonly leadPageRepository: LeadPageRepository,
    private readonly locationScope: LocationScopeService,
    private readonly inventoryService: InventoryService,
    private readonly leadOptions: LeadOptionsService,
    private readonly journeyService: JourneyService,
    private readonly context: TenantContext,
  ) {}

  /** A lead outside the user's locations is not found, so its existence is not shown. */
  async detail(id: string): Promise<LeadDetail> {
    const locationIds = await this.locationScope.allowedIds();
    const row = await this.leadPageRepository.findDetail(id, locationIds);
    if (!row) {
      throw new AppException(ERROR_CODE.NOT_FOUND);
    }
    const logged = row.logs.flatMap(({ assigneeIds }) => assigneeIds);
    const hosts = row.appointments.flatMap(({ hostId }) => hostId ?? []);
    const peopleIds = [...new Set([...row.bdcIds, ...logged, ...hosts])];
    const vehicleIds = row.vehicles.flatMap(({ inventoryVehicleId: v }) => (v ? [v] : []));
    const [people, vehicles, documents, steps] = await Promise.all([
      this.leadPageRepository.findPeople(peopleIds),
      this.inventoryService.itemsOf(vehicleIds),
      this.leadOptions.list('document_type'),
      this.journeyService.steps(),
    ]);
    const lookups = {
      people: new Map(people.map((person) => [person.id, toUserSummary(person)])),
      vehicles,
      documents,
      steps,
    };
    return toLeadDetail(row, lookups, new Date());
  }

  async change<R>(id: string, mutate: LeadMutation<LeadChanges, R>): Promise<ChangeResult<R>> {
    const lead = await this.state(id);
    // A sold lead never reopens: the deal is in the DMS; new interest is a new lead
    if (lead.statusCode === 'sold') {
      throw new AppException(ERROR_CODE.INVALID_STATE, MESSAGES.DETAIL.LEAD_SOLD);
    }
    const changes = new LeadChanges(lead, await this.journeyService.steps());
    const result = mutate(lead, changes);
    if (!isEmptySet(changes.set)) {
      // In a linked account the log names the person who signed in
      const { originUserId, userId } = this.context.user;
      await this.leadPageRepository.save(lead, changes.set, originUserId ?? userId);
    }
    return { lead, detail: await this.detail(id), result };
  }

  async state(id: string): Promise<LeadState> {
    const locationIds = await this.locationScope.allowedIds();
    const lead = await this.leadPageRepository.findState(id, locationIds);
    if (!lead) {
      throw new AppException(ERROR_CODE.NOT_FOUND);
    }
    return lead;
  }

  async assertMember(userId: string | null | undefined): Promise<void> {
    if (userId && !(await this.leadPageRepository.isActiveMember(userId))) {
      throw new AppException(ERROR_CODE.VALIDATION_FAILED, MESSAGES.DETAIL.ASSIGNEE_INVALID);
    }
  }
}
