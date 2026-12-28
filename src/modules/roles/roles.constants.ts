export const ROLES_API = {
  TAG: 'Roles',
  ROUTE: 'roles',
  SUMMARY: { LIST: 'List the system roles' },
} as const;

export const SETTINGS_ROLES_API = {
  TAG: 'Settings: roles',
  ROUTE: 'settings/roles',
  BY_ID: ':id',
  ID: 'id',
  SUMMARY: {
    LIST: "The dealership's roles: default ones (its own copy once edited) and custom ones",
    CREATE: 'Add a custom role; the name is unique in the dealership',
    UPDATE:
      'Edit the name and the full permission list of a role, default or custom; not the locked role. Members get it on their next request',
  },
} as const;

/** Custom roles share this key; default roles keep their seeded key, also in a dealership's copy. */
export const CUSTOM_ROLE_KEY = 'CUSTOM';

export const ROLE_LIMITS = { NAME_MAX: 40 } as const;
