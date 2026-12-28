export const PLATFORM_USERS_API = {
  TAG: 'Admin: super admins',
  ROUTE: 'admin/users',
  ID: 'id',
  STATUS: ':id/status',
  RESEND_INVITE: ':id/resend-invite',
  SUMMARY: {
    LIST: 'Super admins, newest first. search matches the name and email',
    CREATE: 'Invite a super admin by email',
    STATUS:
      'Activate or deactivate a super admin. Not yourself, and one super admin always stays active',
    RESEND_INVITE: 'Email a new invite to an invited super admin. Older links stop working',
  },
} as const;
