import type { CallDetail, CallSummary, NumberedPage } from "@readback/shared";
import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "./client";
import { numberedListOptions, toQueryString, type PageRequest } from "./query";

export type CallFilters = {
  hasFindings?: boolean;
  language?: string;
  from?: string; // ISO datetime
  to?: string;
};

export function useCalls(filters: CallFilters, paging: PageRequest) {
  return useQuery({
    queryKey: ["calls", filters, paging],
    queryFn: () => apiFetch<NumberedPage<CallSummary>>(`/api/calls${toQueryString({ ...filters, ...paging })}`),
    ...numberedListOptions,
  });
}

export function useCall(id: string) {
  return useQuery({
    queryKey: ["call", id],
    queryFn: () => apiFetch<CallDetail>(`/api/calls/${id}`),
    refetchInterval: 30_000,
  });
}
