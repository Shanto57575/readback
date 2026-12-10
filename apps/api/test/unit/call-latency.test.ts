import type { TurnLatency } from "@readback/shared";
import { describe, expect, it } from "vitest";
import { percentile, toCallLatency } from "../../src/routes/latency.js";

const turn = (number: number, totalMs: number | null, llmMs: number | null = null): TurnLatency => ({
  turn: number,
  sttMs: null,
  llmMs,
  ttsMs: null,
  endpointingMs: null,
  totalMs,
});

describe("percentile (nearest rank)", () => {
  it("picks a measured value, never an average of two", () => {
    expect(percentile([1761, 3627, 3456, 2949], 50)).toBe(2949);
    expect(percentile([1761, 3627, 3456, 2949], 95)).toBe(3627);
    expect(percentile([100, 200, 300], 50)).toBe(200);
  });

  it("works for one value and gives null for none", () => {
    expect(percentile([420], 50)).toBe(420);
    expect(percentile([420], 95)).toBe(420);
    expect(percentile([], 50)).toBeNull();
  });

  it("does not change the input", () => {
    const values = [3, 1, 2];
    percentile(values, 50);
    expect(values).toEqual([3, 1, 2]);
  });
});

describe("toCallLatency", () => {
  it("returns the turns with p50 and p95 per stage, skipping unmeasured turns", () => {
    const turns = [turn(1, 1000, 500), turn(2, 3000, null), turn(3, 2000, 700)];
    expect(toCallLatency(turns)).toEqual({
      turns,
      p50: { sttMs: null, llmMs: 500, ttsMs: null, endpointingMs: null, totalMs: 2000 },
      p95: { sttMs: null, llmMs: 700, ttsMs: null, endpointingMs: null, totalMs: 3000 },
    });
  });

  it("gives null for a call without turns or with a stored value of the wrong shape", () => {
    expect(toCallLatency(null)).toBeNull();
    expect(toCallLatency([])).toBeNull();
    expect(toCallLatency([{ turn: 1, totalMs: "slow" }])).toBeNull();
  });
});
