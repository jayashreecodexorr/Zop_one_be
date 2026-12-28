import { LIMITS } from '@common/constants';
import { expiresIn, generateToken, hashToken } from '@common/utils/token.util';
import type { NewInvite } from './invitations.types';

/** Use `data` in a nested Prisma create and send `token` by email. */
export function createInvite(): NewInvite {
  const token = generateToken();
  return {
    token,
    data: { tokenHash: hashToken(token), expiresAt: expiresIn(LIMITS.INVITE_SECONDS) },
  };
}

/** Nested write for a membership: older open invites stop working when a new one is sent. */
export const replaceInvites = ({ data }: NewInvite) => ({
  deleteMany: { acceptedAt: null },
  create: data,
});
