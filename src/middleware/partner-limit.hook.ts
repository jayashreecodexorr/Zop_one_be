import type { FastifyInstance } from 'fastify';
import { LIMITS } from '@common/constants';
import { PARTNER_PATH } from './api-case.hook';

/** Partner calls hold up to 500 vehicles, more than the 1 MB every other route accepts. */
export function registerPartnerLimitHook(fastify: FastifyInstance): void {
  fastify.addHook('onRoute', (route) => {
    if (route.url.startsWith(PARTNER_PATH)) {
      route.bodyLimit = LIMITS.PARTNER_BODY_MAX_BYTES;
    }
  });
}
