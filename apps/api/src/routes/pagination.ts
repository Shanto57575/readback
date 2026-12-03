// Paging by id, newest first. UUIDv7 ids start with a timestamp, so `id desc` is creation order
// (to the millisecond). Two modes share these helpers:
// - cursor: `id < cursor` is a stable "next page".
// - page number: skip whole pages, and count the matching rows for the total.

export const newestFirst = { id: "desc" as const };

type PageQuery = { cursor?: string | undefined; page?: number | undefined; limit: number };

// The `where` part: only cursor paging narrows by id.
export function afterCursor(query: PageQuery) {
  return !query.page && query.cursor ? { id: { lt: query.cursor } } : {};
}

// The skip/take part. Callers fetch limit + 1 rows: the extra one only tells whether another page exists.
export function pageWindow(query: PageQuery) {
  const skip = query.page ? (query.page - 1) * query.limit : 0;
  return { skip, take: query.limit + 1 };
}

// Counts only for numbered pages; cursor paging never needs the total.
export function countForPage(query: PageQuery, count: () => Promise<number>): Promise<number | null> {
  return query.page ? count() : Promise.resolve(null);
}

export function toPage<T extends { id: string }, R>(rows: T[], query: PageQuery, map: (row: T) => R, total: number | null = null) {
  const pageRows = rows.slice(0, query.limit);
  const last = pageRows.at(-1);
  const page = { items: pageRows.map(map), nextCursor: rows.length > query.limit && last ? last.id : null };
  if (!query.page || total === null) return page;
  return { ...page, total, page: query.page, pageCount: Math.max(1, Math.ceil(total / query.limit)) };
}

export const iso = (date: Date | null) => (date ? date.toISOString() : null);
