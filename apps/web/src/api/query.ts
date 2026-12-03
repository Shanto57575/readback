import { keepPreviousData } from "@tanstack/react-query";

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

export type PageRequest = { page: number; limit: number };

// Shared options for lists with numbered pages.
export const numberedListOptions = {
  // The old page stays on screen while the next one loads, so the table does not flash empty.
  placeholderData: keepPreviousData,
  // No websockets: lists refresh every 30 s and when the window regains focus.
  refetchInterval: 30_000,
};
