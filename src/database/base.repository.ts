import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { ERROR_CODE } from '@common/constants';
import type { QueryArgs, TenantModelRule } from '@common/types/repository.types';
import { AppException } from '@common/utils/app.exception';
import { PrismaService } from '@database/prisma.service';
import { TenantContext } from '@middleware/tenant-context';

/** Tables that belong to one dealership, and whether they use soft delete. */
const TENANT_MODELS: Readonly<Record<string, TenantModelRule>> = {
  [Prisma.ModelName.Lead]: { softDelete: true },
  [Prisma.ModelName.Customer]: { softDelete: true },
  [Prisma.ModelName.Vehicle]: { softDelete: false },
  [Prisma.ModelName.Location]: { softDelete: false },
  [Prisma.ModelName.Membership]: { softDelete: false },
  [Prisma.ModelName.ApiKey]: { softDelete: false },
  [Prisma.ModelName.Team]: { softDelete: false },
};

const CREATE_OPERATIONS = new Set(['create', 'createMany', 'createManyAndReturn']);
const WHERE_OPERATIONS = new Set([
  'findUnique',
  'findUniqueOrThrow',
  'findFirst',
  'findFirstOrThrow',
  'findMany',
  'count',
  'aggregate',
  'groupBy',
  'update',
  'updateMany',
  'updateManyAndReturn',
  'delete',
  'deleteMany',
]);

function scopeArgs<T>(model: string, operation: string, args: T, dealerId: string): T {
  const rule = TENANT_MODELS[model];
  const { where, data } = (args ?? {}) as QueryArgs;
  if (rule && WHERE_OPERATIONS.has(operation)) {
    const softDelete = rule.softDelete ? { deletedAt: null } : {};
    return { ...args, where: { ...where, ...softDelete, dealerId } };
  }
  if (rule && CREATE_OPERATIONS.has(operation)) {
    const scoped = Array.isArray(data)
      ? (data as object[]).map((row) => ({ ...row, dealerId }))
      : { ...data, dealerId };
    return { ...args, data: scoped };
  }
  // Not a tenant table, or an operation that cannot be scoped safely (for example upsert)
  throw new AppException(ERROR_CODE.INTERNAL_ERROR);
}

function createTenantClient(prisma: PrismaService, context: TenantContext) {
  return prisma.$extends({
    query: {
      $allModels: {
        $allOperations: ({ model, operation, args, query }) =>
          query(scopeArgs(model, operation, args, context.dealerId)),
      },
    },
  });
}

/**
 * Parent of every tenant repository. `db` adds dealer_id from the token to each query,
 * so a record of another dealership is never found, even with a correct id.
 * Nested includes and raw SQL are not scoped: add dealerId there yourself.
 */
@Injectable()
export abstract class BaseRepository {
  protected readonly db: ReturnType<typeof createTenantClient>;

  constructor(
    prisma: PrismaService,
    protected readonly context: TenantContext,
  ) {
    this.db = createTenantClient(prisma, context);
  }
}
