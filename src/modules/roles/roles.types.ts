import type { Prisma } from '@prisma/client';
import type { z } from 'zod';
import type { settingsRoleSchema } from './dto/settings-role.dto';

export const ROLE_SELECT = {
  id: true,
  key: true,
  name: true,
  level: true,
  isLocked: true,
  permissions: true,
} satisfies Prisma.RoleSelect;

export type RoleItem = Prisma.RoleGetPayload<{ select: typeof ROLE_SELECT }>;

export interface CachedRole {
  permissions: ReadonlySet<string>;
  expiresAt: number;
}

export type SettingsRoleDto = z.infer<typeof settingsRoleSchema>;

/** Dealership roles as stored: dealerId null for the shared defaults. */
export const TENANT_ROLE_SELECT = {
  id: true,
  key: true,
  name: true,
  dealerId: true,
  parentId: true,
  isLocked: true,
  isSystem: true,
  permissions: true,
} satisfies Prisma.RoleSelect;

export type TenantRoleRow = Prisma.RoleGetPayload<{ select: typeof TENANT_ROLE_SELECT }>;

/** A role on My team. */
export interface SettingsRole {
  id: string;
  name: string;
  isCustom: boolean;
  /** The role that keeps every permission; it cannot change. */
  isLocked: boolean;
  permissions: string[];
}
