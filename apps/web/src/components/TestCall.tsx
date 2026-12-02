import type { VoiceBudgetResponse } from "@readback/shared";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { useCheckVoiceBudget } from "@/api/voice";
import { Mic } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useVoiceCall, type CallState, type CreateVoiceClient } from "@/lib/useVoiceCall";

// "Place a test order": a real voice call from the browser to the Vapi assistant. Shown only when
// VITE_VAPI_PUBLIC_KEY and VITE_VAPI_ASSISTANT_ID are set. Every call spends Vapi credit.
export function TestCall({ createClient }: { createClient?: CreateVoiceClient }) {
  const publicKey = import.meta.env.VITE_VAPI_PUBLIC_KEY as string | undefined;
  const assistantId = import.meta.env.VITE_VAPI_ASSISTANT_ID as string | undefined;
  if (!publicKey || !assistantId) return null;
  return <TestCallBox publicKey={publicKey} assistantId={assistantId} createClient={createClient} />;
}

const STATUS_TEXT: Record<CallState, string> = {
  idle: "Talk to the agent through your microphone.",
  connecting: "Connecting…",
  live: "On the call. Order something, then say goodbye.",
  ended: "Call ended. It appears under Calls within a minute.",
  error: "",
};

type BoxProps = { publicKey: string; assistantId: string; createClient?: CreateVoiceClient };

function TestCallBox({ publicKey, assistantId, createClient }: BoxProps) {
  const call = useVoiceCall({ publicKey, assistantId }, createClient);
  const queryClient = useQueryClient();
  const checkBudget = useCheckVoiceBudget();
  const [budget, setBudget] = useState<VoiceBudgetResponse | null>(null);
  const [checking, setChecking] = useState(false);
  const [budgetError, setBudgetError] = useState<string | null>(null);
  const busy = call.state === "connecting" || call.state === "live";
  const blocked = budget !== null && !budget.allowed;

  // No call starts without a fresh "allowed" from the API: every call spends credit.
  async function placeCall() {
    setChecking(true);
    setBudgetError(null);
    try {
      const latest = await checkBudget();
      setBudget(latest);
      if (latest.allowed) void call.start();
    } catch (err) {
      setBudgetError(err instanceof Error ? err.message : "Could not check today's voice budget");
    } finally {
      setChecking(false);
    }
  }

  // The end-of-call report arrives a few seconds after hang-up; refresh the lists once it may be in.
  useEffect(() => {
    if (call.state !== "ended") return;
    const timer = setTimeout(() => void queryClient.invalidateQueries(), 8000);
    return () => clearTimeout(timer);
  }, [call.state, queryClient]);

  return (
    <div className="grid min-w-0 gap-2.5 rounded-lg bg-sidebar-accent/70 p-3 text-xs" aria-label="Test call">
      <p className="flex items-center gap-2 text-sm font-semibold">
        <Mic className="size-4 text-sidebar-primary" aria-hidden="true" />
        Live test call
        {call.state === "live" && <span className="ml-auto size-2 animate-pulse rounded-full bg-red-400" aria-hidden="true" />}
      </p>
      {busy ? (
        <Button size="sm" className="bg-red-500 text-white hover:bg-red-500/90" onClick={() => void call.stop()} disabled={call.state === "connecting"}>
          End call
        </Button>
      ) : (
        <Button size="sm" className="bg-sidebar-primary font-semibold text-sidebar-primary-foreground hover:bg-sidebar-primary/90" onClick={() => void placeCall()} disabled={checking || blocked}>
          Place a test order
        </Button>
      )}
      {call.state === "live" && <VolumeMeter volume={call.volume} />}
      {blocked ? (
        <p role="alert" className="text-red-300">
          Today's voice budget ({formatUsd(budget.limitMicros)}) is used up. Raise VOICE_DAILY_BUDGET_USD or wait until tomorrow (UTC).
        </p>
      ) : budgetError || call.state === "error" ? (
        <p role="alert" className="text-red-300">{budgetError ?? call.error}</p>
      ) : (
        <p role="status" className="leading-relaxed text-sidebar-muted">{STATUS_TEXT[call.state]}</p>
      )}
      {budget && (
        <p className="tabular text-sidebar-muted">
          Spent today: {formatUsd(budget.spentMicros)} of {formatUsd(budget.limitMicros)}
        </p>
      )}
    </div>
  );
}

// Dollars with cents for the budget line (micros are USD millionths).
const formatUsd = (micros: number) => `$${(micros / 1_000_000).toFixed(2)}`;

// How loud the agent is right now (0–1), so you can see it is talking.
function VolumeMeter({ volume }: { volume: number }) {
  const percent = Math.round(Math.min(Math.max(volume, 0), 1) * 100);
  return (
    <div role="meter" aria-label="Agent volume" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent} className="h-1.5 overflow-hidden rounded bg-sidebar-border">
      <div className="h-full bg-sidebar-primary transition-[width] duration-100" style={{ width: `${percent}%` }} />
    </div>
  );
}
