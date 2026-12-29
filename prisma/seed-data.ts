import { RoleLevel } from '@prisma/client';
import { PERMISSION } from '@common/constants';

/** Screens and work every salesperson has. */
const WORK = [
  'leads.view',
  'leads.create',
  'leads.update',
  'opportunities.view',
  'deals.view',
  'customers.view',
  'inventory.view',
  'appointments.view',
  'appointments.book',
  'tasks.view',
  'conversations.view',
  'teamChat.view',
];
const SALES = [...WORK, 'dashboard.view', 'reports.view', 'leads.markSold'];
const MANAGER = [
  ...SALES,
  'leads.viewAll',
  'leads.assign',
  'leads.delete',
  'bdcQueue.view',
  'reports.team',
  'showroom.manage',
  'quotes.approve',
];
const GENERAL_MANAGER = [...MANAGER, 'integrations.manage', 'users.invite', 'credit.viewSensitive'];

/**
 * First rows of the roles table. After seeding, the database is the only source of roles:
 * the API never reads this file. A parent must come before its children. The locked role of each
 * level (Super Admin, Owner) can never be edited or deleted. Roles that were seeded with fewer
 * permissions got the missing ones in the migration 20261228150000_auth_codes_and_permissions.
 */
export const DEFAULT_ROLES = [
  {
    key: 'SUPER_ADMIN',
    name: 'Super Admin',
    level: RoleLevel.PLATFORM,
    isLocked: true,
    parentKey: null,
    permissions: [
      PERMISSION.TENANTS_VIEW,
      PERMISSION.TENANTS_MANAGE,
      PERMISSION.PLATFORM_USERS_VIEW,
      PERMISSION.PLATFORM_USERS_MANAGE,
      PERMISSION.ROLES_VIEW,
    ],
  },
  {
    key: 'OWNER',
    name: 'Owner',
    level: RoleLevel.TENANT,
    isLocked: true,
    parentKey: null,
    permissions: [...GENERAL_MANAGER, 'roles.view', 'roles.manage', 'dealership.manage'],
  },
  { key: 'GENERAL_MANAGER', name: 'General Manager', permissions: GENERAL_MANAGER },
  { key: 'SALES_MANAGER', name: 'Sales Manager', permissions: MANAGER },
  { key: 'SALES', name: 'Sales', permissions: [...SALES, 'bdcQueue.work'] },
  {
    key: 'BDC',
    name: 'BDC',
    permissions: [
      'leads.view',
      'leads.viewAll',
      'leads.create',
      'leads.update',
      'customers.view',
      'inventory.view',
      'appointments.view',
      'appointments.book',
      'tasks.view',
      'bdcQueue.view',
      'bdcQueue.work',
      'conversations.view',
      'teamChat.view',
    ],
  },
  {
    key: 'RECEPTIONIST',
    name: 'Receptionist',
    permissions: [
      'leads.view',
      'leads.create',
      'appointments.view',
      'showroom.manage',
      'teamChat.view',
    ],
  },
].map((role) => ({ level: RoleLevel.TENANT, isLocked: false, parentKey: 'OWNER', ...role }));
