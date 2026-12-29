import { Injectable } from '@nestjs/common';
import { ERROR_CODE, MESSAGES } from '@common/constants';
import { AppException } from '@common/utils/app.exception';
import { monthStart } from '@common/utils/date.util';
import { toPaginatedList } from '@common/utils/pagination.util';
import { APP_CONFIG } from '@config/app.config';
import { TenantContext } from '@middleware/tenant-context';
import { invalid } from '../records/records.util';
import { LocationScopeService } from '../scope/location-scope.service';
import { CustomersRepository } from './customers.repository';
import type {
  CreatePreferenceDto,
  CustomerDetail,
  CustomerList,
  CustomerRow,
  CustomerScope,
  ListCustomersDto,
  UpdateCustomerDto,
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

  async detail(id: string): Promise<CustomerDetail> {
    const locationIds = await this.locationScope.allowedIds();
    const row = await this.row(id);
    const leads = await this.customersRepository.leadsOf(id, locationIds);
    return { ...toCustomerItem(row), leads: leads.map(toCustomerLead) };
  }

  /** At least one way to reach the customer stays. */
  async update(id: string, dto: UpdateCustomerDto): Promise<CustomerDetail> {
    const row = await this.row(id);
    const contact = { ...row, ...dto };
    if (!contact.phone && !contact.mobile && !contact.email) {
      throw invalid(MESSAGES.DETAIL.EMAIL_OR_PHONE_LEFT);
    }
    await this.customersRepository.update(row, dto, this.actorId);
    return this.detail(id);
  }

  async preferences(id: string) {
    await this.row(id);
    return this.customersRepository.preferencesOf(id);
  }

  async addPreference(id: string, dto: CreatePreferenceDto) {
    await this.row(id);
    await this.customersRepository.addPreference(id, dto, this.actorId);
    return this.customersRepository.preferencesOf(id);
  }

  /** A customer with no lead in the user's locations is not found. */
  private async row(id: string): Promise<CustomerRow> {
    const locationIds = await this.locationScope.allowedIds();
    const row = await this.customersRepository.findInScope(id, locationIds);
    if (!row) {
      throw new AppException(ERROR_CODE.NOT_FOUND);
    }
    return row;
  }

  private get actorId(): string {
    const { originUserId, userId } = this.context.user;
    return originUserId ?? userId;
  }

  private async scope(): Promise<CustomerScope> {
    return {
      dealerId: this.context.dealerId,
      locationIds: await this.locationScope.allowedIds(),
      monthStart: monthStart(new Date(), APP_CONFIG.timeZone),
    };
  }
}
