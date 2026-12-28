import { createHash, randomBytes, randomInt } from 'node:crypto';
import { LIMITS } from '@common/constants';

const DECIMAL_BASE = 10;

/** Random secret for refresh tokens and email links. Store only its hash. */
export const generateToken = (): string => randomBytes(LIMITS.TOKEN_BYTES).toString('base64url');

export const hashToken = (token: string): string =>
  createHash('sha256').update(token).digest('hex');

export const generateOtp = (): string =>
  randomInt(DECIMAL_BASE ** LIMITS.OTP_LENGTH)
    .toString()
    .padStart(LIMITS.OTP_LENGTH, '0');

/** An OTP is short and easy to guess from its hash, so the secret link token is mixed in. */
export const hashOtp = (otp: string, token: string): string => hashToken(`${token}:${otp}`);

export const expiresIn = (seconds: number): Date =>
  new Date(Date.now() + seconds * LIMITS.SECOND_MS);
