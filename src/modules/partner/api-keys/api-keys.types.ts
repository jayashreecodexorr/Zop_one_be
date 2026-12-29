import type { ApiKeyScope, Prisma } from '@prisma/client';
import type { z } from 'zod';
import type { UserSummary } from '@modules/crm/leads/leads.types';
import type { createApiKeySchema } from './dto/create-api-key.dto';

export type CreateApiKeyDto = z.infer<typeof createApiKeySchema>;

export const apiKeySelect = (dealerId: string) =>
  ({
    id: true,
    name: true,
    prefix: true,
    lastFour: true,
    scopes: true,
    createdAt: true,
    sourceId: true,
    lastUsedAt: true,
    expiresAt: true,
    revokedAt: true,
    creator: {
      select: {
        id: true,
        name: true,
        memberships: { where: { dealerId }, select: { role: { select: { name: true } } } },
      },
    },
  }) satisfies Prisma.ApiKeySelect;

export type ApiKeyRow = Prisma.ApiKeyGetPayload<{ select: ReturnType<typeof apiKeySelect> }>;

/** Set from the revoke and the expiry date. */
export type KeyStatus = 'active' | 'revoked' | 'expired';

/** A key as the API returns it; the full key is never sent after it was made. */
export interface ApiKeyItem {
  id: string;
  name: string;
  prefix: string;
  lastFour: string;
  scopes: ApiKeyScope[];
  /** The inventory source the key sends for; null before its first inventory call. */
  sourceId: string | null;
  createdAt: Date;
  createdBy: UserSummary;
  lastUsedAt: Date | null;
  expiresAt: Date | null;
  status: KeyStatus;
}

/** Answer of create: the only time the full key is sent. */
export interface CreatedApiKey extends ApiKeyItem {
  key: string;
}

/** A new key: the secret for the answer and what is stored. */
export interface GeneratedKey {
  key: string;
  prefix: string;
  lastFour: string;
  keyHash: string;
}

export interface NewApiKey extends Omit<GeneratedKey, 'key'> {
  name: string;
  scopes: ApiKeyScope[];
  createdBy: string;
  sourceId: string | undefined;
  expiresAt: Date | null;
}
