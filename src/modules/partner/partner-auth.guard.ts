import { Injectable, type CanActivate, type ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { TenantStatus, type ApiKeyScope } from '@prisma/client';
import { ERROR_CODE, LIMITS, MESSAGES } from '@common/constants';
import { AppException } from '@common/utils/app.exception';
import { hashToken } from '@common/utils/token.util';
import { BEARER, PARTNER_SCOPE_KEY } from './partner.constants';
import { PartnerRepository } from './partner.repository';
import type { CallCount, PartnerKey, PartnerRequest } from './partner.types';

/**
 * Checks the API key of a partner call: it exists, is not revoked or expired, its dealership is
 * active, it has the scope of the route and stays under PARTNER_CALLS_PER_MINUTE.
 */
@Injectable()
export class PartnerAuthGuard implements CanActivate {
  /** Calls per key in the current minute. Kept in memory, so per server. */
  private readonly calls = new Map<string, CallCount>();

  constructor(
    private readonly reflector: Reflector,
    private readonly partnerRepository: PartnerRepository,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<PartnerRequest>();
    const key = await this.findKey(request.headers.authorization);
    const scope = this.reflector.get<ApiKeyScope | undefined>(
      PARTNER_SCOPE_KEY,
      context.getHandler(),
    );
    if (scope && !key.scopes.includes(scope)) {
      throw new AppException(ERROR_CODE.FORBIDDEN, MESSAGES.DETAIL.SCOPE_MISSING);
    }
    this.count(key.id);
    request.partner = key;
    return true;
  }

  private async findKey(header = ''): Promise<PartnerKey> {
    const [type, token] = header.split(' ');
    const row =
      type === BEARER && token ? await this.partnerRepository.findKey(hashToken(token)) : null;
    const isWorking = row && !row.revokedAt && (!row.expiresAt || row.expiresAt > new Date());
    if (!row || !isWorking || row.tenant.deletedAt) {
      throw new AppException(ERROR_CODE.AUTH_INVALID, MESSAGES.DETAIL.API_KEY_INVALID);
    }
    if (row.tenant.status !== TenantStatus.ACTIVE) {
      throw new AppException(ERROR_CODE.TENANT_SUSPENDED);
    }
    const { id, dealerId, prefix, lastFour, scopes, tenant } = row;
    return { id, dealerId, prefix, lastFour, scopes, locationId: tenant.locations[0]?.id ?? null };
  }

  private count(keyId: string): void {
    const minute = Math.floor(Date.now() / LIMITS.MINUTE_MS);
    const current = this.calls.get(keyId);
    const count = current?.minute === minute ? current.count + 1 : 1;
    if (count > LIMITS.PARTNER_CALLS_PER_MINUTE) {
      throw new AppException(ERROR_CODE.RATE_LIMITED);
    }
    this.calls.set(keyId, { minute, count });
  }
}
