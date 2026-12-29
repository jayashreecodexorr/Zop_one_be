import type { FastifyInstance } from 'fastify';
import { camelKeys, toCamel } from '@common/utils/case.util';
import { APP_CONFIG } from '@config/app.config';
import { PARTNER_API } from '@modules/partner/partner.constants';

/** Partners send their own field names; their parsers read the payload as it comes. */
export const PARTNER_PATH = `/${APP_CONFIG.apiPrefix}/${PARTNER_API.ROUTE}/`;

/** Fastify keeps its own query object, so its keys are renamed where they are. */
const renameInPlace = (query: unknown): void => {
  if (!query || typeof query !== 'object') {
    return;
  }
  const record = query as Record<string, unknown>;
  for (const [key, value] of Object.entries(record)) {
    const name = toCamel(key);
    if (name !== key) {
      delete record[key];
      record[name] = value;
    }
  }
};

/**
 * Turns the snake_case keys of a request body and query into the camelCase the code uses.
 * Runs after the body is parsed and before validation; the response side is ResponseInterceptor.
 */
export function registerApiCaseHook(fastify: FastifyInstance): void {
  fastify.addHook('preValidation', (request, _reply, done) => {
    if (!request.url.startsWith(PARTNER_PATH)) {
      request.body = camelKeys(request.body);
      renameInPlace(request.query);
    }
    done();
  });
}
