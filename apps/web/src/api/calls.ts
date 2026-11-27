import type { CallDetail, CallSummary, Page } from "@readback/shared";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { apiFetch } from "./client";
import { pagedListOptions, toQueryString } from "./query";

export type CallFilters = {
  hasFindings?: boolean;
  language?: string;
  from?: string; // ISO datetime
  to?: string;
};

export function useCalls(filters: CallFilters) {
  return useInfiniteQuery({
    queryKey: ["calls", filters],
    queryFn: ({ pageParam }) =>
      apiFetch<Page<CallSummary>>(`/api/calls${toQueryString({ ...filters, cursor: pageParam })}`),
    ...pagedListOptions,
  });
}

export function useCall(id: string) {
  return useQuery({
    queryKey: ["call", id],
    queryFn: () => apiFetch<CallDetail>(`/api/calls/${id}`),
    refetchInterval: 30_000,
  });
}
