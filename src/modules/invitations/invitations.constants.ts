export const INVITATIONS_API = {
  TAG: 'Auth: invites',
  ROUTE: 'auth',
  GET: 'invites/:token',
  TOKEN: 'token',
  ACCEPT: 'accept-invite',
  SUMMARY: {
    GET: 'Read an invite before accepting it. hasAccount: the email can already log in',
    ACCEPT:
      'Accept an invite and log in. password and confirm_password are needed only when has_account is false. Sets the refresh cookie',
  },
} as const;
