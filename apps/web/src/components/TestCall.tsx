import { useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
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
  const busy = call.state === "connecting" || call.state === "live";

  // The end-of-call report arrives a few seconds after hang-up; refresh the lists once it may be in.
  useEffect(() => {
    if (call.state !== "ended") return;
    const timer = setTimeout(() => void queryClient.invalidateQueries(), 8000);
    return () => clearTimeout(timer);
  }, [call.state, queryClient]);

  return (
    <div className="grid min-w-0 gap-2 rounded-md border p-2 text-xs" aria-label="Test call">
      <p className="font-medium">Live test call</p>
      {busy ? (
        <Button size="sm" variant="destructive" onClick={() => void call.stop()} disabled={call.state === "connecting"}>
          End call
        </Button>
      ) : (
        <Button size="sm" onClick={() => void call.start()}>
          Place a test order
        </Button>
      )}
      {call.state === "live" && <VolumeMeter volume={call.volume} />}
      {call.state === "error" ? (
        <p role="alert" className="text-destructive">{call.error}</p>
      ) : (
        <p role="status" className="text-muted-foreground">{STATUS_TEXT[call.state]}</p>
      )}
    </div>
  );
}

// How loud the agent is right now (0–1), so you can see it is talking.
function VolumeMeter({ volume }: { volume: number }) {
  const percent = Math.round(Math.min(Math.max(volume, 0), 1) * 100);
  return (
    <div role="meter" aria-label="Agent volume" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent} className="h-1.5 overflow-hidden rounded bg-muted">
      <div className="h-full bg-primary transition-[width] duration-100" style={{ width: `${percent}%` }} />
    </div>
  );
}
