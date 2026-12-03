import type { NumberedPage, Page, TicketResponse, TicketStatus } from "@readback/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "./client";
import { numberedListOptions, toQueryString, type PageRequest } from "./query";

// The mock kitchen board shows the latest 100 tickets; finished ones come from useDoneTickets.
export function useTickets() {
  return useQuery({
    queryKey: ["tickets"],
    queryFn: () => apiFetch<Page<TicketResponse>>("/api/tickets?limit=100"),
    refetchInterval: 30_000,
  });
}

// The Done column grows forever, so it has numbered pages.
export function useDoneTickets(paging: PageRequest) {
  return useQuery({
    queryKey: ["tickets", "done", paging],
    queryFn: () => apiFetch<NumberedPage<TicketResponse>>(`/api/tickets${toQueryString({ status: "done", ...paging })}`),
    ...numberedListOptions,
  });
}

export function useUpdateTicket() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, status }: { id: string; status: TicketStatus }) =>
      apiFetch<{ ticket: TicketResponse }>(`/api/tickets/${id}`, { method: "PATCH", body: { status } }),
    onSuccess: () =>
      Promise.all(["tickets", "calls", "call"].map((key) => queryClient.invalidateQueries({ queryKey: [key] }))),
  });
}
