import { SetMetadata } from '@nestjs/common';
import type { ApiKeyScope } from '@prisma/client';
import { ERROR_CODE } from '@common/constants';
import { AppException } from '@common/utils/app.exception';
import { APP_CONFIG } from '@config/app.config';
import {
  IDEMPOTENCY_HEADER,
  IDEMPOTENCY_KEY_MAX,
  LOGGED_HEADERS,
  PARTNER_SCOPE_KEY,
} from './partner.constants';
import type { PartnerCall, PartnerRequest } from './partner.types';

/** The API key scope a partner route needs. */
export const PartnerScope = (scope: ApiKeyScope) => SetMetadata(PARTNER_SCOPE_KEY, scope);

const headerText = (value: string | string[] | undefined): string =>
  Array.isArray(value) ? value.join(', ') : (value ?? '');

/** The call as the log keeps it: the path without the API prefix, the key masked. */
export const callOf = (request: PartnerRequest, body: unknown): PartnerCall => {
  const key = request.partner;
  if (!key) {
    throw new AppException(ERROR_CODE.AUTH_INVALID);
  }
  const headers: Record<string, string> = { authorization: `Bearer ${key.prefix}…${key.lastFour}` };
  for (const name of LOGGED_HEADERS) {
    const value = headerText(request.headers[name]);
    if (value) {
      headers[name] = value;
    }
  }
  const [path = ''] = request.url.split('?');
  return {
    key,
    method: request.method,
    path: path.replace(`/${APP_CONFIG.apiPrefix}`, ''),
    headers,
    body,
    idempotencyKey:
      headerText(request.headers[IDEMPOTENCY_HEADER]).slice(0, IDEMPOTENCY_KEY_MAX) || null,
  };
};
