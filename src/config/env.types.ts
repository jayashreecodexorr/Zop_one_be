import type { z } from 'zod';
import type { envSchema, seedEnvSchema } from './env.config';

export type Env = z.infer<typeof envSchema>;
export type SeedEnv = z.infer<typeof seedEnvSchema>;
