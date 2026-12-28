import { z } from 'zod';
import { LIMITS } from '@common/constants';

/** Page numbers start at 1. */
export const paginationSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(LIMITS.PAGE_SIZE_MAX).default(LIMITS.PAGE_SIZE_DEFAULT),
});

export type PageArgs = z.infer<typeof paginationSchema>;

export interface PaginatedList<T> {
  items: T[];
  page: number;
  limit: number;
  /** Items on all pages. */
  total: number;
  /** 0 when the list is empty. */
  totalPages: number;
}

/** Prisma `skip` and `take` of one page. */
export interface PageQuery {
  skip: number;
  take: number;
}
