import { RoleLevel } from '@prisma/client';
import { PERMISSION } from '@common/constants';

const { LEADS_VIEW, LEADS_VIEW_ALL, LEADS_CREATE, LEADS_UPDATE, LEADS_DELETE, SHOWROOM_MANAGE } =
  PERMISSION;
const ALL_LEADS = [
  LEADS_VIEW,
  LEADS_VIEW_ALL,
  LEADS_CREATE,
  LEADS_UPDATE,
  LEADS_DELETE,
  SHOWROOM_MANAGE,
];
const WORK_LEADS = [LEADS_VIEW, LEADS_CREATE, LEADS_UPDATE];

/**
 * First rows of the roles table. After seeding, the database is the only source of roles:
 * the API never reads this file. A parent must come before its children. The locked role of each
 * level (Super Admin, Owner) can never be edited or deleted.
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
    permissions: [
      PERMISSION.ROLES_VIEW,
      PERMISSION.DEALERSHIP_MANAGE,
      PERMISSION.INTEGRATIONS_MANAGE,
      PERMISSION.USERS_INVITE,
      PERMISSION.ROLES_MANAGE,
      ...ALL_LEADS,
    ],
  },
  {
    key: 'GENERAL_MANAGER',
    name: 'General Manager',
    permissions: [...ALL_LEADS, PERMISSION.USERS_INVITE],
  },
  { key: 'SALES_MANAGER', name: 'Sales Manager', permissions: ALL_LEADS },
  { key: 'SALES', name: 'Sales', permissions: WORK_LEADS },
  { key: 'BDC', name: 'BDC', permissions: WORK_LEADS },
  {
    key: 'RECEPTIONIST',
    name: 'Receptionist',
    permissions: [LEADS_VIEW, LEADS_CREATE, SHOWROOM_MANAGE],
  },
].map((role) => ({ level: RoleLevel.TENANT, isLocked: false, parentKey: 'OWNER', ...role }));
