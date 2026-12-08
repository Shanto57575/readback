import { describe, expect, it } from "vitest";
import { vapiAdapter } from "../../src/vapi/adapter.js";
import { toTurnLatency, turnLatenciesFromReport } from "../../src/vapi/turn-latency.js";
import { loadFixture } from "../helpers/vapi.js";

// Real end-of-call reports captured on live calls (Nov–Dec 2026).
const captured = (name: string) => loadFixture(`captured/${name}`);
const CAPTURED_REPORTS = [
  ["bn-t1-s1-eocr", 2],
  ["bn-t1-s1-r2-eocr", 4],
  ["bn-t2-s1-eocr", 7],
  ["en-changed-qty-eocr", 4],
  ["en-clean-eocr", 3],
  ["en-unknown-item-eocr", 5],
] as const;

describe("reading turnLatencies from a report", () => {
  it.each(CAPTURED_REPORTS)("finds every turn of %s, numbered from 1", (name, turns) => {
    const result = turnLatenciesFromReport(captured(name));
    expect(result?.map((turn) => turn.turn)).toEqual(Array.from({ length: turns }, (_, index) => index + 1));
  });

  it("gives undefined when the report has no per-turn metrics", () => {
    expect(turnLatenciesFromReport(loadFixture("eocr-clean"))).toBeUndefined(); // hand-written, no metrics
    expect(turnLatenciesFromReport({ message: { artifact: { performanceMetrics: { turnLatencies: "x" } } } })).toBeUndefined();
    expect(turnLatenciesFromReport(null)).toBeUndefined();
  });

  it("still processes a report whose metrics look different, just without latency", () => {
    const report = captured("en-clean-eocr") as { message: { artifact: Record<string, unknown> } };
    report.message.artifact.performanceMetrics = { turnLatencies: [{ turnLatency: "slow" }] };
    const normalized = vapiAdapter.normalize(report);
    expect(normalized?.eventType).toBe("end-of-call-report");
    expect(normalized?.turnLatencies).toBeUndefined();
  });

  it("is carried on the normalized end-of-call report", () => {
    expect(vapiAdapter.normalize(captured("en-clean-eocr"))?.turnLatencies).toHaveLength(3);
  });
});

// TODO(human): remove `.skip` once toTurnLatency in src/vapi/turn-latency.ts is written.
// Values are copied from bn-t1-s1-r2-eocr.json. Turn 4 is left out on purpose: it has
// transcriberLatency 0 that is not listed as unmeasured, and how to show that is your call.
// Add a test for it once you've decided.
describe.skip("mapping one Vapi turn (TODO(human))", () => {
  const turns = turnLatenciesFromReport(captured("bn-t1-s1-r2-eocr"))!;

  it("renames the stages when every stage was measured", () => {
    expect(turns[2]).toEqual({ turn: 3, sttMs: 191, llmMs: 568, ttsMs: 854, endpointingMs: 101, totalMs: 1761 });
  });

  it("gives null, not 0, for stages Vapi lists as unmeasured", () => {
    expect(turns[1]).toEqual({ turn: 2, sttMs: 575, llmMs: null, ttsMs: null, endpointingMs: 1501, totalMs: 3456 });
  });

  it("gives null for an unmeasured stage even when Vapi sent a number for it", () => {
    expect(turns[0]).toEqual({ turn: 1, sttMs: null, llmMs: 563, ttsMs: 657, endpointingMs: 1501, totalMs: 3627 });
  });

  it("gives null for a stage that is missing from the turn", () => {
    expect(toTurnLatency({ turnLatency: 900 }, 1)).toEqual({ turn: 1, sttMs: null, llmMs: null, ttsMs: null, endpointingMs: null, totalMs: 900 });
  });
});
