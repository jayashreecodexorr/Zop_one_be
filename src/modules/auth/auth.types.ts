import {
  MembershipStatus,
  type Prisma,
  type TenantStatus,
  type SessionEndReason,
} from '@prisma/client';
import type { z } from 'zod';
import type { changePasswordSchema } from './dto/change-password.dto';
import type { forgotPasswordSchema } from './dto/forgot-password.dto';
import type { loginSchema } from './dto/login.dto';
import type { resetPasswordSchema } from './dto/reset-password.dto';
import type { signupSchema } from './dto/signup.dto';
import type { verifyResetCodeSchema } from './dto/verify-reset-code.dto';

export type ChangePasswordDto = z.infer<typeof changePasswordSchema>;
export type ForgotPasswordDto = z.infer<typeof forgotPasswordSchema>;
export type LoginDto = z.infer<typeof loginSchema>;
export type ResetPasswordDto = z.infer<typeof resetPasswordSchema>;
export type VerifyResetCodeDto = z.infer<typeof verifyResetCodeSchema>;
export type SignupDto = z.infer<typeof signupSchema>;

export interface ClientInfo {
  device: string | null;
  ip: string;
}

/** Where a device works: a dealership, a read-only view, or neither (Master Panel); actingUserId in a linked account. */
export interface SessionPointer {
  dealerId: string | null;
  viewSessionId: string | null;
  actingUserId: string | null;
}

export interface NewSession extends ClientInfo, SessionPointer {
  userId: string;
  tokenHash: string;
  expiresAt: Date;
}

export type RotatedSession = Omit<NewSession, 'userId'>;

export interface ActiveSession extends SessionPointer {
  id: string;
  userId: string;
}

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
}

/** Response of login, refresh, switch-tenant and view sessions. */
export interface LoginResult {
  accessToken: string;
  expiresIn: number;
}

export const ACCESS_SELECT = {
  status: true,
  memberships: {
    select: { roleId: true, dealerId: true, tenant: { select: { status: true } } },
  },
} satisfies Prisma.UserSelect;

export type UserAccess = Prisma.UserGetPayload<{ select: typeof ACCESS_SELECT }>;

export type AccessMembership = UserAccess['memberships'][number];

const OPEN_MEMBERSHIPS = {
  where: { status: MembershipStatus.ACTIVE, dealerId: { not: null }, tenant: { deletedAt: null } },
  select: { roleId: true, dealerId: true, tenant: { select: { status: true } } },
} satisfies Prisma.User$membershipsArgs;

/** What a switch into a linked account checks. */
export const LINK_ACCESS_SELECT = {
  credentialVersion: true,
  linkedDealerId: true,
  linkedUser: {
    select: { email: true, status: true, credentialVersion: true, memberships: OPEN_MEMBERSHIPS },
  },
} satisfies Prisma.LinkedAccountSelect;

export type LinkAccess = Prisma.LinkedAccountGetPayload<{ select: typeof LINK_ACCESS_SELECT }>;

export interface ActiveView {
  id: string;
  dealerId: string;
}

export interface CurrentUserProfile {
  id: string;
  email: string;
  name: string;
  roleKey: string;
  /** Shown next to the name. */
  roleName: string;
  permissions: string[];
  tenant: { id: string; name: string; status: TenantStatus } | null;
  isReadOnly: boolean;
}

/** An emailed OTP and the seconds it works. */
export interface CodeSent {
  expiresIn: number;
}

export interface NewSuperAdmin {
  name: string;
  email: string;
  passwordHash: string;
}

export interface CreatedSuperAdmin {
  id: string;
  name: string;
  email: string;
  createdAt: Date;
}

export interface ResetUser {
  id: string;
  name: string;
  email: string;
}

export interface NewPasswordReset {
  userId: string;
  tokenHash: string;
  otpHash: string;
  otpExpiresAt: Date;
  expiresAt: Date;
}

export interface LoginUser {
  id: string;
  passwordHash: string | null;
}

/** What the auth guard reads on every request: the device's session and the member now. */
export interface LiveState {
  session: { revokedAt: Date | null; endReason: SessionEndReason | null } | null;
  membership: { roleId: string; status: MembershipStatus } | null;
}
