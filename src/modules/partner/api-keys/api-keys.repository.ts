import { Injectable } from '@nestjs/common';
import { BaseRepository } from '@database/base.repository';
import { apiKeySelect, type ApiKeyRow, type NewApiKey } from './api-keys.types';

/** this.db adds dealer_id to every query. */
@Injectable()
export class ApiKeysRepository extends BaseRepository {
  create(key: NewApiKey): Promise<ApiKeyRow> {
    const { dealerId } = this.context;
    return this.db.apiKey.create({
      data: { ...key, dealerId },
      select: apiKeySelect(dealerId),
    });
  }
}
