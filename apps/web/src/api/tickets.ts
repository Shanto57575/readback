import type { Page, TicketResponse, TicketStatus } from "@readback/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "./client";

// The mock kitchen board shows the latest 100 tickets.
export function useTickets() {
  return useQuery({
    queryKey: ["tickets"],
    queryFn: () => apiFetch<Page<TicketResponse>>("/api/tickets?limit=100"),
    refetchInterval: 30_000,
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
