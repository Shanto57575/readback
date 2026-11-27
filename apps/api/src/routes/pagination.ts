// Cursor pagination by id, newest first. UUIDv7 ids start with a timestamp, so `id desc` is
// creation order (to the millisecond) and `id < cursor` is a stable "next page".

export const newestFirst = { id: "desc" as const };

export function afterCursor(cursor: string | undefined) {
  return cursor ? { id: { lt: cursor } } : {};
}

// Callers fetch limit + 1 rows: the extra one only tells whether another page exists.
export function toPage<T extends { id: string }, R>(rows: T[], limit: number, map: (row: T) => R) {
  const pageRows = rows.slice(0, limit);
  const last = pageRows.at(-1);
  return { items: pageRows.map(map), nextCursor: rows.length > limit && last ? last.id : null };
}

export const iso = (date: Date | null) => (date ? date.toISOString() : null);
