import { useState } from "react";
import { Link } from "react-router";
import { useDemo, useSimulateCall } from "@/api/demo";
import { Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/native-select";

// Demo mode only (DEMO_MODE=true on the API): pushes a scenario through the real tool and
// webhook routes, so a demo works without any voice credit.
export function SimulateCall() {
  const demo = useDemo();
  const simulate = useSimulateCall();
  const [scenario, setScenario] = useState("");

  if (!demo.data?.enabled) return null;
  const result = simulate.data;

  return (
    // min-w-0 + w-full: a native <select> is as wide as its longest option unless told otherwise,
    // which pushed it out of the sidebar.
    <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-2.5 rounded-lg border border-dashed border-sidebar-border p-3 text-xs" aria-label="Demo mode">
      <p className="flex items-center gap-2 text-sm font-semibold">
        <Sparkles className="size-4 text-sidebar-primary" aria-hidden="true" />
        Demo mode
      </p>
      <p className="leading-relaxed text-sidebar-muted">Play a recorded scenario through the real checks. No voice credit used.</p>
      <NativeSelect aria-label="Scenario" className="h-8 w-full min-w-0 truncate border-sidebar-border bg-sidebar text-xs text-sidebar-foreground" value={scenario} onChange={(e) => setScenario(e.target.value)}>
        <option value="">Random scenario</option>
        {demo.data.scenarios.map((s) => (
          <option key={s.id} value={s.id}>
            {s.name}
          </option>
        ))}
      </NativeSelect>
      <Button size="sm" variant="outline" className="border-sidebar-primary/60 bg-transparent text-sidebar-foreground hover:bg-sidebar-primary hover:text-sidebar-primary-foreground" disabled={simulate.isPending} onClick={() => simulate.mutate(scenario || undefined)}>
        {simulate.isPending ? "Simulating…" : "Simulate call"}
      </Button>
      {simulate.isError && <p role="alert" className="text-red-300">{simulate.error.message}</p>}
      {result && !simulate.isPending && (
        <p role="status">
          {result.scenario.name}:{" "}
          {result.callId ? <Link to={`/calls/${result.callId}`} className="font-semibold text-sidebar-primary underline underline-offset-2">open call</Link> : "done"}
        </p>
      )}
    </div>
  );
}
