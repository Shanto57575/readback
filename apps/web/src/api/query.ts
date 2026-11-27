import type { Page } from "@readback/shared";

// "?a=1&b=x" from an object, skipping empty values. Order is kept, so query keys stay stable.
export function toQueryString(params: Record<string, string | number | boolean | undefined>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === "") continue;
    search.set(key, String(value));
  }
  const text = search.toString();
  return text ? `?${text}` : "";
}

// Shared options for cursor-paginated lists (useInfiniteQuery).
export const pagedListOptions = {
  initialPageParam: undefined as string | undefined,
  getNextPageParam: <T>(last: Page<T>) => last.nextCursor ?? undefined,
  // No websockets: lists refresh every 30 s and when the window regains focus.
  refetchInterval: 30_000,
};

// All items of every loaded page, in order.
export function flattenPages<T>(pages: Page<T>[] | undefined): T[] {
  return pages?.flatMap((page) => page.items) ?? [];
}
