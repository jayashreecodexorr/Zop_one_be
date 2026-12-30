import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { ERROR_CODE } from '@common/constants';
import type { QueryArgs, TenantModelRule } from '@common/types/repository.types';
import { AppException } from '@common/utils/app.exception';
import { PrismaService } from '@database/prisma.service';
import { TenantContext } from '@middleware/tenant-context';

/** Tables that belong to one dealership, whether they use soft delete, and which are scoped by their lead. */
const TENANT_MODELS: Readonly<Record<string, TenantModelRule>> = {
  [Prisma.ModelName.Lead]: { softDelete: true },
  [Prisma.ModelName.Customer]: { softDelete: true },
  [Prisma.ModelName.Vehicle]: { softDelete: false },
  [Prisma.ModelName.InventorySource]: { softDelete: false },
  [Prisma.ModelName.InventoryRecord]: { softDelete: false },
  [Prisma.ModelName.Location]: { softDelete: false },
  [Prisma.ModelName.Membership]: { softDelete: false },
  [Prisma.ModelName.ApiKey]: { softDelete: false },
  [Prisma.ModelName.Team]: { softDelete: false },
  [Prisma.ModelName.LeadOption]: { softDelete: false },
  [Prisma.ModelName.JourneyStep]: { softDelete: false },
  [Prisma.ModelName.ContactPreference]: { softDelete: false },
  [Prisma.ModelName.VehiclePreference]: { softDelete: false },
  [Prisma.ModelName.Inquiry]: { softDelete: false },
  [Prisma.ModelName.Attachment]: { softDelete: false },
  [Prisma.ModelName.Activity]: { softDelete: false },
  [Prisma.ModelName.Lender]: { softDelete: false },
  [Prisma.ModelName.CreditApplication]: { softDelete: false },
  [Prisma.ModelName.Applicant]: { softDelete: false },
  [Prisma.ModelName.ApplicantAddress]: { softDelete: false },
  [Prisma.ModelName.Employment]: { softDelete: false },
  [Prisma.ModelName.Receipt]: { softDelete: false },
  [Prisma.ModelName.Appraisal]: { softDelete: false },
  [Prisma.ModelName.AppraisalLien]: { softDelete: false },
  [Prisma.ModelName.AppraisalOffer]: { softDelete: false },
  [Prisma.ModelName.AppraisalPhoto]: { softDelete: false },
  [Prisma.ModelName.TestDrive]: { softDelete: false },
  [Prisma.ModelName.TaxProfile]: { softDelete: false },
  [Prisma.ModelName.Worksheet]: { softDelete: false },
  [Prisma.ModelName.WorksheetVersion]: { softDelete: false },
  [Prisma.ModelName.WorksheetLine]: { softDelete: false },
  [Prisma.ModelName.PaymentOption]: { softDelete: false },
  [Prisma.ModelName.Communication]: { softDelete: false },
  [Prisma.ModelName.Task]: { softDelete: false },
  [Prisma.ModelName.Appointment]: { softDelete: false },
  [Prisma.ModelName.LeadVehicle]: { softDelete: false, viaLead: true },
  [Prisma.ModelName.LeadNote]: { softDelete: false, viaLead: true },
  [Prisma.ModelName.TradeIn]: { softDelete: false, viaLead: true },
  [Prisma.ModelName.LeadLog]: { softDelete: false, viaLead: true },
  [Prisma.ModelName.LeadRequestedItem]: { softDelete: false, viaLead: true },
};

/** The dictionary's created_by and updated_by, written for records whose own code does not name them. */
const STAMPED_MODELS = new Set<string>([
  Prisma.ModelName.Lead,
  Prisma.ModelName.Customer,
  Prisma.ModelName.ContactPreference,
  Prisma.ModelName.Vehicle,
  Prisma.ModelName.Attachment,
  Prisma.ModelName.Activity,
  Prisma.ModelName.AppraisalPhoto,
  Prisma.ModelName.WorksheetLine,
  Prisma.ModelName.PaymentOption,
  Prisma.ModelName.LeadVehicle,
  Prisma.ModelName.LeadNote,
  Prisma.ModelName.LeadRequestedItem,
]);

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

/** The person of the request on every row that is written; a value the caller gave stays. */
function stampArgs<T>(model: string, operation: string, args: T, userId: string): T {
  const { data } = (args ?? {}) as QueryArgs;
  if (!data || !STAMPED_MODELS.has(model)) {
    return args;
  }
  const stamp = CREATE_OPERATIONS.has(operation)
    ? { createdBy: userId, updatedBy: userId }
    : { updatedBy: userId };
  const stamped = Array.isArray(data)
    ? (data as object[]).map((row) => ({ ...stamp, ...row }))
    : { ...stamp, ...data };
  return { ...args, data: stamped };
}

function scopeArgs<T>(model: string, operation: string, args: T, dealerId: string): T {
  const rule = TENANT_MODELS[model];
  const { where, data } = (args ?? {}) as QueryArgs;
  // Rows without their own dealer_id belong to the dealership of their lead; check the lead before a create
  if (rule?.viaLead) {
    return CREATE_OPERATIONS.has(operation)
      ? args
      : { ...args, where: { ...where, lead: { dealerId, deletedAt: null } } };
  }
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

export function createTenantClient(prisma: PrismaService, context: TenantContext) {
  return prisma.$extends({
    query: {
      $allModels: {
        $allOperations: ({ model, operation, args, query }) => {
          const { originUserId, userId } = context.user;
          const stamped = stampArgs(model, operation, args, originUserId ?? userId);
          return query(scopeArgs(model, operation, stamped, context.dealerId));
        },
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
