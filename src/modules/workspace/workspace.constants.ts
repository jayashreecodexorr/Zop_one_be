export const WORKSPACE_API = {
  TAG: 'Auth: workspace',
  ROUTE: 'auth',
  GET: 'workspace',
  ACCOUNTS: 'accounts',
  LINK: 'accounts/link',
  SWITCH: 'accounts/switch',
  SUMMARY: {
    GET: 'The locations the user may see in the current dealership',
    ACCOUNTS:
      'The login of this device and its linked dealership accounts. Needs dealership.manage in the own dealership',
    LINK: 'Sign in to another dealership login and save the link (also to sign in again after its password changed). Works in it right away',
    SWITCH:
      'Work in a linked account without a password, or back in the own one (userId of the origin). Returns a new access token',
  },
} as const;
