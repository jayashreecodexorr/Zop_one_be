import type { Prisma } from '@prisma/client';
import type { z } from 'zod';
import type { acceptInviteSchema } from './dto/accept-invite.dto';

export type AcceptInviteDto = z.infer<typeof acceptInviteSchema>;

/** The secret goes in the email; only data, with its hash, is stored. */
export interface NewInvite {
  token: string;
  data: { tokenHash: string; expiresAt: Date };
}

export const OPEN_INVITE_SELECT = {
  membership: {
    select: {
      id: true,
      userId: true,
      dealerId: true,
      user: { select: { name: true, email: true, passwordHash: true } },
      tenant: { select: { name: true, ownerName: true } },
      role: { select: { isLocked: true } },
    },
  },
} satisfies Prisma.InvitationSelect;

export type OpenInvite = Prisma.InvitationGetPayload<{ select: typeof OPEN_INVITE_SELECT }>;

export type InviteMembership = OpenInvite['membership'];

/** Response of GET /auth/invites/:token. */
export interface InviteInfo {
  tenantName: string | null;
  name: string;
  email: string;
  hasAccount: boolean;
}
