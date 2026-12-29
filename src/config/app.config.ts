import type { CookieSerializeOptions } from '@fastify/cookie';
import { loadEnv } from './env.config';

const env = loadEnv();
const API_PREFIX = 'api/v1';
const SMTP_TLS_PORT = 465;
const UPLOADS_PATH = 'uploads';
const PUBLIC_URL = env.PUBLIC_URL ?? `http://localhost:${env.PORT}`;

export const APP_CONFIG = {
  appName: env.APP_NAME,
  timeZone: env.APP_TIME_ZONE,
  port: env.PORT,
  host: '0.0.0.0',
  appUrl: env.APP_URL,
  apiPrefix: API_PREFIX,
  corsMethods: ['GET', 'POST', 'PATCH', 'DELETE'] as string[],
  databaseUrl: env.DATABASE_URL,
  mongoUrl: env.MONGO_URL,
  jwtAccessSecret: env.JWT_ACCESS_SECRET,
  jwtAlgorithm: 'HS256',
  dataEncryptionKey: env.DATA_ENCRYPTION_KEY,
  ownerPassword: env.OWNER_PASSWORD,
  inviteUrl: `${env.APP_URL}/invite/accept`,
  swagger: {
    enabled: env.SWAGGER_ENABLED,
    path: 'api/docs',
    title: `${env.APP_NAME} API`,
    description: `Log in with POST /${API_PREFIX}/auth/login, then paste the access token in Authorize.`,
    version: '1.0',
  },
} as const;

/** Files are kept in a local folder for now; object storage replaces it in production. */
export const UPLOADS_CONFIG = {
  directory: UPLOADS_PATH,
  routePrefix: `/${UPLOADS_PATH}/`,
  logoFolder: 'logos',
  logoBaseUrl: `${PUBLIC_URL}/${UPLOADS_PATH}/logos/`,
  /** Encrypted files of leads; never served as they are, only through /attachments. */
  privateDirectory: 'private-files',
  attachmentBaseUrl: `${PUBLIC_URL}/${API_PREFIX}/attachments/`,
} as const;

/** The connection is always encrypted: from the start on port 465, with STARTTLS on other ports. */
export const MAIL_CONFIG = {
  from: { name: env.APP_NAME, address: env.MAIL_FROM },
  smtp: {
    pool: true,
    host: env.SMTP_HOST,
    port: env.SMTP_PORT,
    secure: env.SMTP_PORT === SMTP_TLS_PORT,
    requireTLS: true,
    auth: { user: env.SMTP_USER, pass: env.SMTP_PASSWORD },
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 15_000,
  },
} as const;

export const REFRESH_COOKIE = {
  name: 'refresh_token',
  options: {
    httpOnly: true,
    secure: env.NODE_ENV === 'production',
    sameSite: 'strict',
    path: `/${API_PREFIX}/auth`,
  } satisfies CookieSerializeOptions,
} as const;
