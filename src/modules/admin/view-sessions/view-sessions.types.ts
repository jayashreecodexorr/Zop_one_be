import type { z } from 'zod';
import type { startViewSessionSchema } from './dto/start-view-session.dto';

export type StartViewSessionDto = z.infer<typeof startViewSessionSchema>;
