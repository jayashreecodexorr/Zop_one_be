import { Prisma } from '@prisma/client';
import { OPEN_LEAD_STATUSES } from './customers.constants';
import type { CustomerFilter, CustomerScope, CustomerSort } from './customers.types';

/** Raw SQL names dealer_id itself: customers with a lead in the user's locations. */
export const scopeSql = ({ dealerId, locationIds }: CustomerScope): Prisma.Sql =>
  Prisma.sql`c.dealer_id = ${dealerId}::uuid AND c.deleted_at IS NULL AND EXISTS (
    SELECT 1 FROM leads l WHERE l.customer_id = c.id AND l.deleted_at IS NULL
    AND l.store_id = ANY(${locationIds}::uuid[]))`;

/** Any open lead of the customer, as openLeadsCount counts them. */
export const hasOpenSql = Prisma.sql`EXISTS (
  SELECT 1 FROM leads o WHERE o.customer_id = c.id AND o.deleted_at IS NULL
  AND o.status_code::text = ANY(${[...OPEN_LEAD_STATUSES]}::text[]))`;

export const filterSql = (filter: CustomerFilter, monthStart: Date): Prisma.Sql => {
  const filters: Record<CustomerFilter, Prisma.Sql> = {
    all: Prisma.sql`TRUE`,
    open_lead: hasOpenSql,
    no_open_lead: Prisma.sql`NOT ${hasOpenSql}`,
    new_this_month: Prisma.sql`c.created_at >= ${monthStart}`,
  };
  return filters[filter];
};

/** The latest lead activity (or lead creation), and at least the customer's own creation. */
const LAST_ACTIVITY = Prisma.sql`GREATEST(c.created_at, (
  SELECT MAX(COALESCE(a.last_activity_at, a.created_at)) FROM leads a
  WHERE a.customer_id = c.id AND a.deleted_at IS NULL))`;

const ORDERS: Readonly<Record<CustomerSort, Prisma.Sql>> = {
  last_activity: Prisma.sql`${LAST_ACTIVITY} DESC, c.id DESC`,
  name: Prisma.sql`lower(c.first_name), lower(c.last_name), c.id`,
  since: Prisma.sql`c.created_at DESC, c.id DESC`,
};

export const orderSql = (sort: CustomerSort): Prisma.Sql => ORDERS[sort];
