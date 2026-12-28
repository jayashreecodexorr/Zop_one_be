import { APP_CONFIG } from '@config/app.config';
import { INVITE_MAIL, ITEMS_MAIL, OTP_MAIL } from './mail.constants';
import type { InviteMail, ItemsMail, MailContent, OtpMail } from './mail.types';

/** Names are typed by users, so they must not be able to add HTML to the email. */
const escapeHtml = (value: string): string =>
  value.replace(/[&<>"']/g, (character) => `&#${character.charCodeAt(0)};`);

export function inviteMail({ name, tenantName, token }: InviteMail): MailContent {
  const { SUBJECT, BUTTON, PLATFORM, EXPIRY, IGNORE } = INVITE_MAIL;
  const link = `${APP_CONFIG.inviteUrl}?token=${token}`;
  const greeting = `Hello ${name},`;
  const intro = tenantName
    ? `You are invited to ${tenantName} on ${APP_CONFIG.appName}.`
    : PLATFORM;
  return {
    subject: SUBJECT,
    text: [greeting, intro, link, EXPIRY, IGNORE].join('\n\n'),
    html: `<p>${escapeHtml(greeting)}</p>
<p>${escapeHtml(intro)}</p>
<p><a href="${link}">${BUTTON}</a></p>
<p>${link}</p>
<p>${EXPIRY}<br>${IGNORE}</p>`,
  };
}

export function otpMail({ name, otp }: OtpMail): MailContent {
  const { SUBJECT, INTRO, EXPIRY, IGNORE } = OTP_MAIL;
  const greeting = `Hello ${name},`;
  return {
    subject: SUBJECT,
    text: [greeting, INTRO, otp, EXPIRY, IGNORE].join('\n\n'),
    html: `<p>${escapeHtml(greeting)}</p>
<p>${INTRO}</p>
<p style="font-size:24px"><b>${otp}</b></p>
<p>${EXPIRY}<br>${IGNORE}</p>`,
  };
}

export function itemsMail({ name, dealership, items }: ItemsMail): MailContent {
  const greeting = `Hello ${name},`;
  return {
    subject: `Documents for ${dealership}`,
    text: [
      greeting,
      ITEMS_MAIL.INTRO,
      items.map((item) => `- ${item}`).join('\n'),
      ITEMS_MAIL.REPLY,
      dealership,
    ].join('\n\n'),
    html: `<p>${escapeHtml(greeting)}</p>
<p>${ITEMS_MAIL.INTRO}</p>
<ul>${items.map((item) => `<li>${escapeHtml(item)}</li>`).join('')}</ul>
<p>${ITEMS_MAIL.REPLY}</p>
<p>${escapeHtml(dealership)}</p>`,
  };
}
