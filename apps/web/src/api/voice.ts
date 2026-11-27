import type { VoiceBudgetResponse } from "@readback/shared";
import { useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "./client";

// Asked right before every live test call (not on page load), so the answer is never stale.
export function useCheckVoiceBudget() {
  const queryClient = useQueryClient();
  return () =>
    queryClient.fetchQuery({
      queryKey: ["voice-budget"],
      queryFn: () => apiFetch<VoiceBudgetResponse>("/api/voice/budget"),
      staleTime: 0,
    });
}
