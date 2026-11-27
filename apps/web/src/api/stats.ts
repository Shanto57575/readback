import type { StatsResponse } from "@readback/shared";
import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "./client";
import { toQueryString } from "./query";

export type DateRange = { from?: string; to?: string }; // ISO datetimes

export function useStats(range: DateRange) {
  return useQuery({
    queryKey: ["stats", range],
    queryFn: () => apiFetch<StatsResponse>(`/api/stats${toQueryString(range)}`),
    refetchInterval: 30_000,
  });
}
