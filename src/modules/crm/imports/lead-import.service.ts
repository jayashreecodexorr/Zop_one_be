import { Injectable } from '@nestjs/common';
import { ERROR_CODE, MESSAGES } from '@common/constants';
import { AppException } from '@common/utils/app.exception';
import { TenantContext } from '@middleware/tenant-context';
import { LeadOptionsService } from '../lead-options/lead-options.service';
import { LocationScopeService } from '../scope/location-scope.service';
import { customerUpdate, personCheck } from './import-check.util';
import { lookupOf, matchPeople, personOf } from './import-people.util';
import { ImportsRepository } from './imports.repository';
import { ROW_MESSAGE } from './imports.constants';
import type {
  ImportPlanner,
  ImportRecord,
  ImportRowCheck,
  ImportRunOptions,
  LeadImportScope,
  LeadWrites,
  PersonMatch,
} from './imports.types';
import { addLead, emptyLeadWrites } from './lead-import.util';
import { addToOpenLead } from './open-lead-import.util';
import { vehicleLookup } from './lead-words.util';

const knownIdsOf = (matches: PersonMatch[]): string[] =>
  matches.flatMap((match) => (match.kind === 'known' ? [match.customer.id] : []));

/**
 * Leads. Same phone (last 10 digits) or email = the same customer, as in POST /leads. When that
 * customer already has an open lead, the row updates it (source, type, vehicle, notes) instead of adding a
 * second lead; otherwise a new lead is created for the customer.
 */
@Injectable()
export class LeadImportService implements ImportPlanner {
  constructor(
    private readonly importsRepository: ImportsRepository,
    private readonly locationScope: LocationScopeService,
    private readonly leadOptions: LeadOptionsService,
    private readonly context: TenantContext,
  ) {}

  async run(records: ImportRecord[], options: ImportRunOptions): Promise<ImportRowCheck[]> {
    const scope = await this.scope(options);
    const outcomes = records.map(({ values }) => personOf(values));
    const { phoneKeys, emails } = lookupOf(outcomes);
    const known = await this.importsRepository.findCustomers(phoneKeys, emails);
    const matches = matchPeople(outcomes, records, known);
    const [openLeads, vehicles] = await Promise.all([
      this.importsRepository.openLeads(knownIdsOf(matches)),
      this.findVehicles(records),
    ]);
    const writes = emptyLeadWrites();
    const checks = records.map((record, index): ImportRowCheck => {
      const match = matches[index] ?? { kind: 'error', message: ROW_MESSAGE.NAME_MISSING };
      if (match.kind === 'error') {
        return personCheck(record, match, 'error');
      }
      if (match.kind === 'repeat') {
        return personCheck(record, match, 'skip', ROW_MESSAGE.sameAs(match.usedRow));
      }
      const customer = match.kind === 'known' ? match.customer : null;
      const openLead = customer ? openLeads.get(customer.id) : undefined;
      const vehicle = vehicles.get((record.values.vehicle ?? '').toLowerCase());
      if (customer && openLead) {
        writes.customerUpdates.push(customerUpdate(match.person, customer));
        addToOpenLead(writes, openLead, { values: record.values, vehicle }, scope);
        return personCheck(record, match, 'update');
      }
      const { person } = match;
      addLead(
        writes,
        { person, customerId: customer?.id ?? null, values: record.values, vehicle },
        scope,
      );
      return personCheck(record, match, 'new');
    });
    if (!options.isDryRun) {
      await this.save(writes);
    }
    return checks;
  }

  /** A source found by its words, for example Meta Ads, joins the list of the dealership. */
  private async save(writes: LeadWrites): Promise<void> {
    const sources = [
      ...writes.leads.map(({ sourceId }) => sourceId),
      ...writes.leadUpdates.map(({ data }) => data.sourceId),
    ].filter((code) => typeof code === 'string');
    await this.leadOptions.ensureKnown('lead_source', sources);
    await this.importsRepository.saveLeads(writes);
  }

  /** The chosen location, or the only one of the user. A check without one uses the first. */
  private async scope({ storeId, isDryRun }: ImportRunOptions): Promise<LeadImportScope> {
    const allowed = await this.locationScope.allowedIds();
    if (storeId && !allowed.includes(storeId)) {
      throw new AppException(ERROR_CODE.FORBIDDEN, MESSAGES.DETAIL.LOCATION_NOT_ALLOWED);
    }
    const chosen = storeId ?? (allowed.length === 1 || isDryRun ? allowed[0] : undefined);
    if (!chosen) {
      throw new AppException(ERROR_CODE.VALIDATION_FAILED, MESSAGES.DETAIL.LOCATION_REQUIRED);
    }
    const { dealerId, user } = this.context;
    const [sources, types] = await Promise.all([
      this.leadOptions.list('lead_source'),
      this.leadOptions.list('purchase_type'),
    ]);
    return { dealerId, storeId: chosen, actorId: user.userId, sources, types };
  }

  /** The vehicle cell is matched to the inventory by stock number or VIN; other text is kept as a name. */
  private async findVehicles(records: ImportRecord[]) {
    const cells = records.flatMap(({ values }) => (values.vehicle ? [values.vehicle] : []));
    const vehicles = await this.importsRepository.findVehicles(
      cells,
      cells.map((cell) => cell.toUpperCase()),
    );
    return vehicleLookup(vehicles);
  }
}
