import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { TenantContext } from '@middleware/tenant-context';
import { customerUpdate, personCheck } from './import-check.util';
import { lookupOf, matchPeople, personOf } from './import-people.util';
import { ImportsRepository } from './imports.repository';
import { ROW_MESSAGE } from './imports.constants';
import type {
  CustomerWrites,
  ImportPlanner,
  ImportRecord,
  ImportRowCheck,
  ImportRunOptions,
} from './imports.types';

/** Customers: the same phone (last 10 digits) or email updates the customer instead of adding one. */
@Injectable()
export class CustomerImportService implements ImportPlanner {
  constructor(
    private readonly importsRepository: ImportsRepository,
    private readonly context: TenantContext,
  ) {}

  async run(records: ImportRecord[], { isDryRun }: ImportRunOptions): Promise<ImportRowCheck[]> {
    const outcomes = records.map(({ values }) => personOf(values));
    const { phoneKeys, emails } = lookupOf(outcomes);
    const known = await this.importsRepository.findCustomers(phoneKeys, emails);
    const matches = matchPeople(outcomes, records, known);
    const writes: CustomerWrites = { creates: [], updates: [] };
    const { dealerId } = this.context;
    const checks = records.map((record, index): ImportRowCheck => {
      const match = matches[index] ?? { kind: 'error', message: ROW_MESSAGE.NAME_MISSING };
      switch (match.kind) {
        case 'error':
          return personCheck(record, match, 'error');
        case 'repeat':
          return personCheck(record, match, 'skip', ROW_MESSAGE.sameAs(match.usedRow));
        case 'known':
          writes.updates.push(customerUpdate(match.person, match.customer));
          return personCheck(record, match, 'update');
        default:
          writes.creates.push({
            id: randomUUID(),
            dealerId,
            createdBy: this.context.user.userId,
            ...match.person,
          });
          return personCheck(record, match, 'new');
      }
    });
    if (!isDryRun && (writes.creates.length || writes.updates.length)) {
      await this.importsRepository.saveCustomers(writes);
    }
    return checks;
  }
}
