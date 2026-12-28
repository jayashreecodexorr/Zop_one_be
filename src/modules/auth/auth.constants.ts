export const AUTH_API = {
  TAG: 'Auth',
  ROUTE: 'auth',
  SIGNUP: 'signup',
  LOGIN: 'login',
  REFRESH: 'refresh',
  LOGOUT: 'logout',
  ME: 'me',
  FORGOT_PASSWORD: 'forgot-password',
  RESET_PASSWORD: 'reset-password',
  CHANGE_PASSWORD: 'change-password',
  SUMMARY: {
    SIGNUP: 'Create the first super admin. Works only while there is none',
    LOGIN:
      'Log in. Super admins get the Master Panel, others their last used dealership. Sets the refresh cookie',
    REFRESH: 'Get a new access token using the refresh token cookie',
    LOGOUT: 'Log out this device',
    ME: 'Current user, dealership and whether this is a read-only view',
    FORGOT_PASSWORD:
      'Step 1: emails an OTP and returns a token for step 2. Same answer for unknown emails. Call again for a new OTP',
    RESET_PASSWORD:
      'Step 2: send the token, the OTP and the new password. Logs out all devices of the user',
    CHANGE_PASSWORD: 'Change the password while logged in. Logs out the other devices',
  },
} as const;
