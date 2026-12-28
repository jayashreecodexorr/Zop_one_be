import { randomBytes } from 'node:crypto';
import { compare, hash } from 'bcrypt';
import { z } from 'zod';
import { LIMITS, MESSAGES } from '@common/constants';

/** Rules for every new password. */
export const passwordSchema = z
  .string()
  .min(LIMITS.PASSWORD_MIN)
  .refine(
    (password) => Buffer.byteLength(password) <= LIMITS.PASSWORD_MAX_BYTES,
    MESSAGES.DETAIL.PASSWORD_TOO_LONG,
  );

export const hashPassword = (password: string): Promise<string> =>
  hash(password, LIMITS.BCRYPT_ROUNDS);

let dummyHash: Promise<string> | undefined;

/** A missing user or password still costs one bcrypt check, so response time does not reveal valid emails. */
export async function verifyPassword(
  password: string,
  passwordHash?: string | null,
): Promise<boolean> {
  if (passwordHash) {
    return compare(password, passwordHash);
  }
  dummyHash ??= hashPassword(randomBytes(LIMITS.TOKEN_BYTES).toString('base64url'));
  await compare(password, await dummyHash);
  return false;
}
