import { existsSync } from 'node:fs';
import { z } from 'zod';
import { passwordSchema } from '@common/utils/password.util';
import type { Env, SeedEnv } from './env.types';

const ENV_FILE = '.env';
const DEFAULT_PORT = 4000;
const MIN_SECRET_LENGTH = 32;

export const envSchema = z.object({
  /** Product name in emails and Swagger; the name may change, so it lives only here. */
  APP_NAME: z.string().trim().min(1).default('CRM'),
  /** The dealerships' time zone, for "today" (appointments today). */
  APP_TIME_ZONE: z
    .string()
    .default('America/Toronto')
    .refine((zone) => Intl.supportedValuesOf('timeZone').includes(zone), 'Unknown time zone'),
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(DEFAULT_PORT),
  APP_URL: z.url().transform((url) => url.replace(/\/+$/, '')),
  SWAGGER_ENABLED: z.stringbool().default(false),
  DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
  MONGO_URL: z.string().regex(/^mongodb(\+srv)?:\/\//, 'Must start with mongodb://'),
  JWT_ACCESS_SECRET: z.string().min(MIN_SECRET_LENGTH),
  SMTP_HOST: z.string().min(1),
  SMTP_PORT: z.coerce.number().int().positive(),
  SMTP_USER: z.string().min(1),
  SMTP_PASSWORD: z.string().min(1),
  MAIL_FROM: z.email(),
  /** Encrypts SINs, licence numbers and private files: 32 bytes as 64 hex characters. Never change it later. */
  DATA_ENCRYPTION_KEY: z
    .string()
    .regex(/^[0-9a-f]{64}$/i, 'Must be 64 hex characters')
    .optional(),
  /** First password of owners created without an invite. Leave it out to allow only invites. */
  OWNER_PASSWORD: passwordSchema.optional(),
  /** Address of this API, used in links to uploaded files. Default: http://localhost:PORT */
  PUBLIC_URL: z
    .url()
    .transform((url) => url.replace(/\/+$/, ''))
    .optional(),
});

export const seedEnvSchema = envSchema.pick({ DATABASE_URL: true });

function parseEnv<T extends z.ZodType>(schema: T): z.infer<T> {
  if (existsSync(ENV_FILE)) {
    process.loadEnvFile(ENV_FILE);
  }
  const result = schema.safeParse(process.env);
  if (!result.success) {
    throw new Error(`Invalid environment variables:\n${z.prettifyError(result.error)}`);
  }
  return result.data;
}

export const loadEnv = (): Env => parseEnv(envSchema);
export const loadSeedEnv = (): SeedEnv => parseEnv(seedEnvSchema);
