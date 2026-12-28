export const INVITATIONS_API = {
  TAG: 'Auth: invites',
  ROUTE: 'auth',
  GET: 'invites/:token',
  TOKEN: 'token',
  ACCEPT: 'accept-invite',
  SUMMARY: {
    GET: 'Read an invite before accepting it. hasAccount: the email can already log in',
    ACCEPT:
      'Accept an invite. password and confirmPassword are needed only when hasAccount is false',
  },
} as const;
