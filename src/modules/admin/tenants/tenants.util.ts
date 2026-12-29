import { toLocationItem } from '@modules/admin/locations/locations.util';
import { DMS_NOT_CONNECTED } from './tenants.constants';
import type { TenantItem, TenantRow } from './tenants.types';

export const toTenantItem = ({ locations: [location], ...tenant }: TenantRow): TenantItem => ({
  id: tenant.id,
  name: tenant.name,
  status: tenant.status,
  owner: { name: tenant.ownerName, email: tenant.email, phone: tenant.phone },
  logoUrl: tenant.logoUrl,
  location: location ? toLocationItem(location) : null,
  usersCount: tenant._count.memberships,
  dmsStatus: DMS_NOT_CONNECTED,
  createdAt: tenant.createdAt,
});
