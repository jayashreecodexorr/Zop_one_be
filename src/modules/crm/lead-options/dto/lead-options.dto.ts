import { z } from 'zod';
import { MESSAGES } from '@common/constants';
import { ADDABLE_KINDS, OPTION_LIMITS } from '../lead-options.constants';

/** The code of an entry of a dealership list; the service checks that the list has it. */
export const optionCode = z.string().trim().min(1).max(OPTION_LIMITS.CODE_MAX);

/** Body of POST /leads/options. */
export const addOptionSchema = z.strictObject({
  kind: z.enum(ADDABLE_KINDS),
  label: z
    .string()
    .trim()
    .max(OPTION_LIMITS.LABEL_MAX)
    .regex(/[\p{L}\p{N}]/u, MESSAGES.DETAIL.OPTION_NAME),
  parentCode: optionCode.nullable().optional(),
});
