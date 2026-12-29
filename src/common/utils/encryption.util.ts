import {
  createCipheriv,
  createDecipheriv,
  createHmac,
  randomBytes,
  timingSafeEqual,
} from 'node:crypto';
import { ERROR_CODE, MESSAGES } from '@common/constants';
import { AppException } from '@common/utils/app.exception';
import { APP_CONFIG } from '@config/app.config';

/** AES-256-GCM: a random IV, the tag that proves nothing was changed, then the data. */
const CIPHER = { NAME: 'aes-256-gcm', IV_BYTES: 12, TAG_BYTES: 16 } as const;

const keyOf = (): Buffer => {
  const { dataEncryptionKey } = APP_CONFIG;
  if (!dataEncryptionKey) {
    throw new AppException(ERROR_CODE.INVALID_STATE, MESSAGES.DETAIL.ENCRYPTION_MISSING);
  }
  return Buffer.from(dataEncryptionKey, 'hex');
};

export const encryptBytes = (data: Buffer): Buffer => {
  const iv = randomBytes(CIPHER.IV_BYTES);
  const cipher = createCipheriv(CIPHER.NAME, keyOf(), iv);
  const body = Buffer.concat([cipher.update(data), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), body]);
};

export const decryptBytes = (saved: Buffer): Buffer => {
  const bodyStart = CIPHER.IV_BYTES + CIPHER.TAG_BYTES;
  const decipher = createDecipheriv(CIPHER.NAME, keyOf(), saved.subarray(0, CIPHER.IV_BYTES));
  decipher.setAuthTag(saved.subarray(CIPHER.IV_BYTES, bodyStart));
  return Buffer.concat([decipher.update(saved.subarray(bodyStart)), decipher.final()]);
};

export const encryptText = (text: string): string =>
  encryptBytes(Buffer.from(text)).toString('base64');

export const decryptText = (saved: string): string =>
  decryptBytes(Buffer.from(saved, 'base64')).toString();

/** Proves a link was made by this API and not changed. */
export const signText = (text: string): string =>
  createHmac('sha256', APP_CONFIG.jwtAccessSecret).update(text).digest('base64url');

export const isSignatureOf = (signature: string, text: string): boolean => {
  const expected = Buffer.from(signText(text));
  const given = Buffer.from(signature);
  return given.length === expected.length && timingSafeEqual(given, expected);
};
