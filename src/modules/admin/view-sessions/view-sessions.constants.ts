export const VIEW_SESSIONS_API = {
  TAG: 'Admin: read-only view',
  ROUTE: 'admin/view-sessions',
  CURRENT: 'current',
  SUMMARY: {
    START:
      'Look at a dealership read-only. Returns an access token for it; an open view of it is reused',
    END: 'End the read-only view. Returns a Master Panel access token',
  },
} as const;
