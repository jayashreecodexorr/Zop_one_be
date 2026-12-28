/**
 * Names of the actions the API can protect. Which role has which permission is stored only in the
 * roles table, never here.
 */
export const PERMISSION = {
  TENANTS_VIEW: 'tenants.view',
  TENANTS_MANAGE: 'tenants.manage',
  PLATFORM_USERS_VIEW: 'platform-users.view',
  PLATFORM_USERS_MANAGE: 'platform-users.manage',
  ROLES_VIEW: 'roles.view',
  LEADS_VIEW: 'leads.view',
  /** Every lead of the locations, not only your own: the All tab of the board. */
  LEADS_VIEW_ALL: 'leads.viewAll',
  LEADS_CREATE: 'leads.create',
  LEADS_UPDATE: 'leads.update',
  LEADS_DELETE: 'leads.delete',
  /** Reception: check-in, check-out and appointments, without editing leads. */
  SHOWROOM_MANAGE: 'showroom.manage',
  DEALERSHIP_MANAGE: 'dealership.manage',
  INTEGRATIONS_MANAGE: 'integrations.manage',
  USERS_INVITE: 'users.invite',
  ROLES_MANAGE: 'roles.manage',
} as const;

/**
 * Every permission a dealership role may hold, the API's and the screens' (menus the frontend shows).
 * A role saved from My team may only use these names.
 */
export const TENANT_PERMISSIONS = [
  'dashboard.view',
  'leads.view',
  'leads.viewAll',
  'leads.create',
  'leads.update',
  'leads.delete',
  'leads.assign',
  'leads.markSold',
  'opportunities.view',
  'deals.view',
  'customers.view',
  'inventory.view',
  'appointments.view',
  'appointments.book',
  'showroom.manage',
  'tasks.view',
  'bdcQueue.view',
  'bdcQueue.work',
  'conversations.view',
  'teamChat.view',
  'reports.view',
  'reports.team',
  'integrations.manage',
  'users.invite',
  'roles.manage',
  'roles.view',
  'dealership.manage',
] as const;
