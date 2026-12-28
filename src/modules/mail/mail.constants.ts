import { LIMITS } from '@common/constants';
import { APP_CONFIG } from '@config/app.config';

const { appName } = APP_CONFIG;

export const INVITE_MAIL = {
  SUBJECT: `You are invited to ${appName}`,
  BUTTON: 'Accept invite',
  PLATFORM: `You are invited to manage ${appName} as a super admin.`,
  EXPIRY: `This link works once and expires in ${LIMITS.INVITE_HOURS} hours.`,
  IGNORE: 'If you did not expect this email, you can ignore it.',
} as const;

export const OTP_MAIL = {
  SUBJECT: `Your ${appName} verification code`,
  INTRO: 'Use this code to set your new password:',
  EXPIRY: `This code expires in ${LIMITS.OTP_MINUTES} minutes. Never share it with anyone.`,
  IGNORE: 'If you did not ask for this code, you can ignore this email.',
} as const;

export const ITEMS_MAIL = {
  INTRO: 'To move ahead with your vehicle, please send us these documents:',
  REPLY: 'You can reply to this email with the documents, or bring them to the dealership.',
} as const;
