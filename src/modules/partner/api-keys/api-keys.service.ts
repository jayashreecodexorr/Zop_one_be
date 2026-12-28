import { Injectable } from '@nestjs/common';
import { LIMITS } from '@common/constants';
import type { RequestUser } from '@common/types/request-user.types';
import { AUDIT_ACTION, AUDIT_ENTITY } from '@modules/audit/audit.constants';
import { AuditService } from '@modules/audit/audit.service';
import { ApiKeysRepository } from './api-keys.repository';
import type { CreateApiKeyDto, CreatedApiKey } from './api-keys.types';
import { generateApiKey, toApiKeyItem } from './api-keys.util';

@Injectable()
export class ApiKeysService {
  constructor(
    private readonly apiKeysRepository: ApiKeysRepository,
    private readonly auditService: AuditService,
  ) {}

  /** The full key is returned once; only its hash is saved. */
  async create(
    { userId }: RequestUser,
    { name, scopes, expiresInDays }: CreateApiKeyDto,
  ): Promise<CreatedApiKey> {
    const { key, ...stored } = generateApiKey();
    const expiresAt = expiresInDays ? new Date(Date.now() + expiresInDays * LIMITS.DAY_MS) : null;
    const row = await this.apiKeysRepository.create({
      ...stored,
      name,
      scopes,
      createdBy: userId,
      expiresAt,
    });
    await this.auditService.record({
      action: AUDIT_ACTION.CREATE,
      entity: AUDIT_ENTITY.API_KEY,
      entityId: row.id,
      after: { name, scopes, prefix: row.prefix, expiresAt: expiresAt?.toISOString() ?? null },
    });
    return { key, ...toApiKeyItem(row) };
  }
}
