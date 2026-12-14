import type { VoiceBudgetResponse } from "@readback/shared";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { useCheckVoiceBudget } from "@/api/voice";
import { Mic } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useServerWake, type Ping, type ServerStatus } from "@/lib/server-wake";
import { useVoiceCall, type CallState, type CreateVoiceClient } from "@/lib/useVoiceCall";

// "Place a test order": a real voice call from the browser to the Vapi assistant. Shown only when
// VITE_VAPI_PUBLIC_KEY and VITE_VAPI_ASSISTANT_ID are set. Every call spends Vapi credit.
export function TestCall({ createClient, ping }: { createClient?: CreateVoiceClient; ping?: Ping }) {
  const publicKey = import.meta.env.VITE_VAPI_PUBLIC_KEY as string | undefined;
  const assistantId = import.meta.env.VITE_VAPI_ASSISTANT_ID as string | undefined;
  if (!publicKey || !assistantId) return null;
  return <TestCallBox publicKey={publicKey} assistantId={assistantId} createClient={createClient} ping={ping} />;
}

const STATUS_TEXT: Record<CallState, string> = {
  idle: "Talk to the agent through your microphone.",
  connecting: "Connecting…",
  live: "On the call. Order something, then say goodbye.",
  ended: "Call ended. It appears under Calls within a minute.",
  error: "",
};

// Shown instead of the call status while the free-plan API is asleep (see lib/server-wake.ts).
const SERVER_TEXT: Partial<Record<ServerStatus, string>> = {
  waking: "Waking server… Free hosting sleeps when idle, so this can take up to a minute.",
  unreachable: "The server is slow to answer. You can still try a call.",
};

type BoxProps = { publicKey: string; assistantId: string; createClient?: CreateVoiceClient; ping?: Ping };

function TestCallBox({ publicKey, assistantId, createClient, ping }: BoxProps) {
  const call = useVoiceCall({ publicKey, assistantId }, createClient);
  const server = useServerWake(ping);
  const serverBusy = server.status === "checking" || server.status === "waking";
  const queryClient = useQueryClient();
  const checkBudget = useCheckVoiceBudget();
  const [budget, setBudget] = useState<VoiceBudgetResponse | null>(null);
  const [checking, setChecking] = useState(false);
  const [budgetError, setBudgetError] = useState<string | null>(null);
  const busy = call.state === "connecting" || call.state === "live";
  const blocked = budget !== null && !budget.allowed;

  // No call starts without a fresh "allowed" from the API: every call spends credit. The server
  // may have fallen asleep since the page opened, so it is woken first.
  async function placeCall() {
    setChecking(true);
    setBudgetError(null);
    try {
      await server.wake();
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
    <div className="grid min-w-0 gap-2.5 text-xs" aria-label="Test call">
      <p className="flex items-center gap-2 text-sm font-semibold">
        <Mic className="size-4 text-sidebar-primary" aria-hidden="true" />
        Live test call
        {call.state === "live" && <span className="ml-auto size-2 animate-pulse rounded-full bg-red-400" aria-hidden="true" />}
      </p>
      {busy ? (
        <Button size="sm" className="bg-none bg-red-500 text-white shadow-none hover:bg-red-500/90" onClick={() => void call.stop()}>
          End call
        </Button>
      ) : (
        <Button size="sm" onClick={() => void placeCall()} disabled={checking || blocked || serverBusy}>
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
        <p role="status" className="leading-relaxed text-sidebar-muted">{(!busy && SERVER_TEXT[server.status]) || STATUS_TEXT[call.state]}</p>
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
    <div role="meter" aria-label="Agent volume" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent} className="h-1.5 overflow-hidden rounded bg-white/10">
      <div className="bg-brand h-full transition-[width] duration-100" style={{ width: `${percent}%` }} />
    </div>
  );
}
