import type { PageArgs, PageQuery, PaginatedList } from '@common/types/pagination.types';

export const toPageQuery = ({ page, limit }: PageArgs): PageQuery => ({
  skip: (page - 1) * limit,
  take: limit,
});

export const toPaginatedList = <T>(
  items: T[],
  total: number,
  { page, limit }: PageArgs,
): PaginatedList<T> => ({ items, page, limit, total, totalPages: Math.ceil(total / limit) });
