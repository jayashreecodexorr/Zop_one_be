export const AUDIT_ACTION = {
  CREATE: 'create',
  UPDATE: 'update',
  STATUS: 'status',
  DELETE: 'delete',
  INVITE: 'invite',
  ACCEPT_INVITE: 'accept-invite',
  VIEW_START: 'view-start',
  VIEW_END: 'view-end',
  LINK_ADD: 'link-add',
  LINK_REAUTH: 'link-reauth',
  ACCOUNT_SWITCH: 'account-switch',
  IMPORT: 'import',
  REASSIGN: 'reassign',
} as const;

export const AUDIT_ENTITY = {
  TENANT: 'tenant',
  LOCATION: 'location',
  PLATFORM_USER: 'platform-user',
  MEMBERSHIP: 'membership',
  LINKED_ACCOUNT: 'linked-account',
  API_KEY: 'api-key',
  INVENTORY_SOURCE: 'inventory-source',
  IMPORT: 'import',
  ROLE: 'role',
  TEAM: 'team',
} as const;
