import { Injectable } from '@nestjs/common';
import { ERROR_CODE } from '@common/constants';
import { AppException } from '@common/utils/app.exception';
import { monthStart } from '@common/utils/date.util';
import { toPaginatedList } from '@common/utils/pagination.util';
import { APP_CONFIG } from '@config/app.config';
import { TenantContext } from '@middleware/tenant-context';
import { LocationScopeService } from '../scope/location-scope.service';
import { CustomersRepository } from './customers.repository';
import type {
  CustomerDetail,
  CustomerList,
  CustomerScope,
  ListCustomersDto,
} from './customers.types';
import { toCustomerItem, toCustomerLead } from './customers.util';

@Injectable()
export class CustomersService {
  constructor(
    private readonly customersRepository: CustomersRepository,
    private readonly locationScope: LocationScopeService,
    private readonly context: TenantContext,
  ) {}

  async list({ page, limit, filter, sort }: ListCustomersDto): Promise<CustomerList> {
    const scope = await this.scope();
    const [ids, counts] = await Promise.all([
      this.customersRepository.pageIds(scope, filter, sort, { page, limit }),
      this.customersRepository.counts(scope),
    ]);
    const rows = new Map(
      (await this.customersRepository.findRows(ids)).map((row) => [row.id, row]),
    );
    const items = ids.flatMap((id) => {
      const row = rows.get(id);
      return row ? [toCustomerItem(row)] : [];
    });
    return { ...toPaginatedList(items, counts[filter], { page, limit }), counts };
  }

  /** A customer with no lead in the user's locations is not found. */
  async detail(id: string): Promise<CustomerDetail> {
    const { locationIds } = await this.scope();
    const row = await this.customersRepository.findInScope(id, locationIds);
    if (!row) {
      throw new AppException(ERROR_CODE.NOT_FOUND);
    }
    const leads = await this.customersRepository.leadsOf(id, locationIds);
    return { ...toCustomerItem(row), leads: leads.map(toCustomerLead) };
  }

  private async scope(): Promise<CustomerScope> {
    return {
      dealerId: this.context.dealerId,
      locationIds: await this.locationScope.allowedIds(),
      monthStart: monthStart(new Date(), APP_CONFIG.timeZone),
    };
  }
}
