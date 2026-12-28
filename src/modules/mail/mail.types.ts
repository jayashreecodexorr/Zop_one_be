export interface InviteMail {
  to: string;
  name: string;
  /** Null for a super admin invite. */
  tenantName: string | null;
  token: string;
}

export interface OtpMail {
  to: string;
  name: string;
  otp: string;
}

export interface MailContent {
  subject: string;
  text: string;
  html: string;
}

/** Documents asked from the customer of a lead. */
export interface ItemsMail {
  to: string;
  name: string;
  dealership: string;
  /** Labels, for example "Driver's license". */
  items: string[];
}
