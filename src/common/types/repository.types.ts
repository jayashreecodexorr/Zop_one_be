import type { createTenantClient } from '@database/base.repository';

export interface QueryArgs {
  where?: object;
  data?: object | object[];
}

export interface TenantModelRule {
  softDelete: boolean;
  /** The table has no dealer_id; its lead has. */
  viaLead?: boolean;
}

/** The client every tenant repository uses; dealer_id is added to each query. */
export type TenantClient = ReturnType<typeof createTenantClient>;

/** The same client inside a transaction. */
export type TenantTx = Parameters<Parameters<TenantClient['$transaction']>[0]>[0];
