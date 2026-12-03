import type { FindingResponse, NumberedPage, ReviewStatus } from "@readback/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "./client";
import { numberedListOptions, toQueryString, type PageRequest } from "./query";

export type FindingFilters = {
  status?: ReviewStatus;
  severity?: FindingResponse["severity"];
  code?: string;
  from?: string; // ISO datetime
  to?: string;
};

export function useFindings(filters: FindingFilters, paging: PageRequest) {
  return useQuery({
    queryKey: ["findings", filters, paging],
    queryFn: () => apiFetch<NumberedPage<FindingResponse>>(`/api/findings${toQueryString({ ...filters, ...paging })}`),
    ...numberedListOptions,
  });
}

// A review changes the queue, the call's finding counts and the stats, so all three refetch.
export function useReviewFinding() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, reviewStatus }: { id: string; reviewStatus: ReviewStatus }) =>
      apiFetch<{ finding: FindingResponse }>(`/api/findings/${id}`, {
        method: "PATCH",
        body: { reviewStatus },
      }),
    onSuccess: () =>
      Promise.all(
        ["findings", "calls", "call", "stats"].map((key) => queryClient.invalidateQueries({ queryKey: [key] })),
      ),
  });
}
