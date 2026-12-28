export const TEAM_API = {
  TAG: 'Settings: team',
  ROUTE: 'settings/team',
  INVITES: 'invites',
  BY_ID: ':id',
  RESEND: ':id/resend',
  DISABLE: ':id/disable',
  ENABLE: ':id/enable',
  INVITE: ':id/invite',
  REASSIGN: ':id/reassign-leads',
  ID: 'id',
  SUMMARY: {
    LIST: 'Members of the dealership (id is the user id), the roles one can give and the teams',
    INVITE: 'Invite a member by email: name, role, teams. A known email keeps its login',
    UPDATE: 'Change the role or the teams of a member. A new role signs the member out',
    RESEND: 'Email a new invite link to an invited member; older links stop working',
    DISABLE:
      'Deactivate a member: sign-in stops at once (sessions ended). reassignToId moves the open leads first',
    ENABLE: 'Turn a deactivated member back on: active, or invited when they never joined',
    CANCEL: 'Take back an invite not accepted yet; the membership is removed',
    REASSIGN: 'Move the open leads (open, working, nurture) the member owns to an active member',
  },
} as const;

export const TEAMS_API = {
  TAG: 'Settings: teams',
  ROUTE: 'settings/teams',
  BY_ID: ':id',
  ID: 'id',
  SUMMARY: {
    CREATE: 'Add a team: unique name, members (active or invited) and a lead among them or null',
    UPDATE: 'Edit a team; memberIds replaces its members',
  },
} as const;

export const TEAM_LIMITS = { NAME_MAX: 40, MEMBERS_MAX: 500 } as const;
