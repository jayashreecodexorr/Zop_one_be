import type { FastifyRequest } from 'fastify';
import type { PERMISSION } from '@common/constants';

export type Permission = (typeof PERMISSION)[keyof typeof PERMISSION];

/** platform: super admin; tenant: dealership user; view: super admin inside a dealership, read-only. */
export type TokenType = 'platform' | 'tenant' | 'view';

/** Also the access token payload. */
export interface RequestUser {
  userId: string;
  /** The refresh session (device) the token belongs to. */
  sessionId: string;
  type: TokenType;
  /** The role of the token. In a view it is the dealership's locked role (Owner). */
  roleId: string;
  /** Null for a platform token. */
  dealerId: string | null;
  /** The super admin's own role; set only in a view. */
  platformRoleId: string | null;
  viewSessionId: string | null;
  /** The login that signed in on this device, set while it works in a linked account (userId is then the linked user). */
  originUserId: string | null;
}

export type AppRequest = FastifyRequest & { user?: RequestUser };

export interface TenantStore {
  user?: RequestUser;
  ip?: string;
}

/** What a token may reach. actingUserId is the linked user the device works as, or null. */
export interface AccessScope extends Omit<RequestUser, 'userId' | 'sessionId' | 'originUserId'> {
  actingUserId: string | null;
}
