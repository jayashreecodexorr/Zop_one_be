import { z } from 'zod';
import { TENANT_PERMISSIONS } from '@common/constants';
import { ROLE_LIMITS } from '../roles.constants';

/** Body of POST /settings/roles and PATCH /settings/roles/:id; a repeated permission counts once. */
export const settingsRoleSchema = z.strictObject({
  name: z.string().trim().min(1).max(ROLE_LIMITS.NAME_MAX),
  permissions: z
    .array(z.enum(TENANT_PERMISSIONS))
    .transform((permissions) => [...new Set(permissions)]),
});
