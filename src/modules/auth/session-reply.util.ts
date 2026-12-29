import type { FastifyReply, FastifyRequest } from 'fastify';
import { LIMITS } from '@common/constants';
import { REFRESH_COOKIE } from '@config/app.config';
import type { ClientInfo, LoginResult, TokenPair } from './auth.types';

/** The device of the request, saved with its session. */
export const clientInfo = (request: FastifyRequest): ClientInfo => ({
  device: request.headers['user-agent']?.slice(0, LIMITS.DEVICE_MAX) ?? null,
  ip: request.ip,
});

/** The refresh token goes in an HttpOnly cookie, the access token in the body. */
export const sendTokens = (
  reply: FastifyReply,
  { accessToken, refreshToken }: TokenPair,
): LoginResult => {
  reply.setCookie(REFRESH_COOKIE.name, refreshToken, {
    ...REFRESH_COOKIE.options,
    maxAge: LIMITS.REFRESH_TOKEN_SECONDS,
  });
  return { accessToken, expiresIn: LIMITS.ACCESS_TOKEN_SECONDS };
};
