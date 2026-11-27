import { useState } from "react";
import { Link } from "react-router";
import { useDemo, useSimulateCall } from "@/api/demo";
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
    <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-2 rounded-md border border-dashed p-2 text-xs" aria-label="Demo mode">
      <p className="font-medium">Demo mode</p>
      <NativeSelect aria-label="Scenario" className="h-8 w-full min-w-0 truncate text-xs" value={scenario} onChange={(e) => setScenario(e.target.value)}>
        <option value="">Random scenario</option>
        {demo.data.scenarios.map((s) => (
          <option key={s.id} value={s.id}>
            {s.name}
          </option>
        ))}
      </NativeSelect>
      <Button size="sm" disabled={simulate.isPending} onClick={() => simulate.mutate(scenario || undefined)}>
        {simulate.isPending ? "Simulating…" : "Simulate call"}
      </Button>
      {simulate.isError && <p role="alert" className="text-destructive">{simulate.error.message}</p>}
      {result && !simulate.isPending && (
        <p role="status">
          {result.scenario.name}:{" "}
          {result.callId ? <Link to={`/calls/${result.callId}`} className="underline">open call</Link> : "done"}
        </p>
      )}
    </div>
  );
}
