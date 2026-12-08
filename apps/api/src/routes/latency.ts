import { turnLatenciesSchema, type CallLatency, type LatencyStages, type TurnLatency } from "@readback/shared";

const STAGES: (keyof LatencyStages)[] = ["sttMs", "llmMs", "ttsMs", "endpointingMs", "totalMs"];

// Call.turnLatencies (JSON) -> the per-turn table plus p50/p95 per stage. null when the call has
// none, or the stored value is not the expected shape.
export function toCallLatency(stored: unknown): CallLatency | null {
  const parsed = turnLatenciesSchema.safeParse(stored);
  if (!parsed.success || parsed.data.length === 0) return null;
  const turns = parsed.data;
  return { turns, p50: stagePercentiles(turns, 50), p95: stagePercentiles(turns, 95) };
}

function stagePercentiles(turns: TurnLatency[], p: number): LatencyStages {
  const result = {} as LatencyStages;
  for (const stage of STAGES) {
    const measured = turns.map((turn) => turn[stage]).filter((ms): ms is number => ms !== null);
    result[stage] = percentile(measured, p);
  }
  return result;
}

// Nearest-rank percentile: the smallest value with at least p% of the values at or below it.
// It always returns a value that was really measured (no interpolation). With 4 turns, p95 is
// the slowest turn. null when nothing was measured.
export function percentile(values: number[], p: number): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const rank = Math.ceil((p / 100) * sorted.length);
  return sorted[Math.max(rank, 1) - 1]!;
}
