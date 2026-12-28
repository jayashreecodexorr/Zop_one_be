import { z } from 'zod';

/** dealerId is the id of the dealership. */
export const startViewSessionSchema = z.strictObject({
  dealerId: z.uuid(),
});
