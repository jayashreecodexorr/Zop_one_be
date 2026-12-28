import type { Prisma } from '@prisma/client';
import type { AUDIT_ACTION, AUDIT_ENTITY } from './audit.constants';

export type AuditAction = (typeof AUDIT_ACTION)[keyof typeof AUDIT_ACTION];
export type AuditEntity = (typeof AUDIT_ENTITY)[keyof typeof AUDIT_ENTITY];

export interface AuditEntry {
  action: AuditAction;
  entity: AuditEntity;
  entityId: string;
  /** The dealership the change belongs to; null or missing for platform changes. */
  dealerId?: string | null;
  before?: Prisma.InputJsonValue;
  after?: Prisma.InputJsonValue;
  /** Needed on public routes, where the request has no user. */
  actorId?: string;
}
