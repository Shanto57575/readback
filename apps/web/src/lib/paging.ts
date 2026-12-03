import { useState } from "react";

export const PAGE_SIZES = [10, 20, 50] as const;

// Page number and page size for one list. Changing the size (or a filter, via reset) goes back
// to page 1, because the old page number may not exist any more.
export function usePaging(initialLimit = 20) {
  const [page, setPage] = useState(1);
  const [limit, setLimitState] = useState(initialLimit);
  return {
    page,
    limit,
    setPage,
    setLimit: (next: number) => {
      setLimitState(next);
      setPage(1);
    },
    reset: () => setPage(1),
  };
}

// The page buttons to show: always the first and last, the current one and its neighbours,
// and "gap" where pages are skipped. 1 … 4 5 6 … 12
export function pageList(page: number, pageCount: number): (number | "gap")[] {
  const shown = new Set([1, pageCount, page - 1, page, page + 1].filter((n) => n >= 1 && n <= pageCount));
  const sorted = [...shown].sort((a, b) => a - b);
  const result: (number | "gap")[] = [];
  for (const n of sorted) {
    const previous = result.at(-1);
    if (typeof previous === "number" && n - previous === 2) result.push(n - 1);
    else if (typeof previous === "number" && n - previous > 2) result.push("gap");
    result.push(n);
  }
  return result;
}

// "21–40 of 183"
export function rangeText(page: number, limit: number, total: number): string {
  if (total === 0) return "0 of 0";
  const first = (page - 1) * limit + 1;
  const last = Math.min(page * limit, total);
  return `${first}–${last} of ${total}`;
}
