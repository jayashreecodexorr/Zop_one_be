import { generateToken, hashToken } from '@common/utils/token.util';
import { toUserSummary } from '@modules/crm/leads/leads.util';
import { KEY_LAST_LENGTH, KEY_PREFIX_LENGTH, KEY_START } from './api-keys.constants';
import type { ApiKeyItem, ApiKeyRow, GeneratedKey, KeyStatus } from './api-keys.types';

/** pk_ and 43 random characters (256 bits). Only the hash is stored. */
export const generateApiKey = (): GeneratedKey => {
  const key = `${KEY_START}${generateToken()}`;
  return {
    key,
    prefix: key.slice(0, KEY_PREFIX_LENGTH),
    lastFour: key.slice(-KEY_LAST_LENGTH),
    keyHash: hashToken(key),
  };
};

export const keyStatus = (
  { revokedAt, expiresAt }: Pick<ApiKeyRow, 'revokedAt' | 'expiresAt'>,
  now = new Date(),
): KeyStatus => {
  if (revokedAt) {
    return 'revoked';
  }
  return expiresAt && expiresAt <= now ? 'expired' : 'active';
};

export const toApiKeyItem = ({ revokedAt, creator, ...key }: ApiKeyRow): ApiKeyItem => ({
  ...key,
  createdBy: toUserSummary(creator),
  status: keyStatus({ revokedAt, expiresAt: key.expiresAt }),
});
