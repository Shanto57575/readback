import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "./client";

type DemoInfo = { enabled: boolean; scenarios: { id: string; name: string }[] };
type SimulateResult = { callId: string | null; providerCallId: string; scenario: { id: string; name: string } };

// Whether the API runs with DEMO_MODE=true (then the dashboard shows "Simulate call").
export function useDemo() {
  return useQuery({
    queryKey: ["demo"],
    queryFn: () => apiFetch<DemoInfo>("/api/demo"),
    staleTime: Infinity,
  });
}

// Runs one scenario through the real Vapi pipeline; afterwards every list may have changed.
export function useSimulateCall() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (scenario?: string) =>
      apiFetch<SimulateResult>("/api/demo/simulate", { method: "POST", body: scenario ? { scenario } : {} }),
    onSuccess: () =>
      queryClient.invalidateQueries({ predicate: (query) => !["me", "demo", "menu"].includes(String(query.queryKey[0])) }),
  });
}
