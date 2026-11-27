import { describe, expect, it } from "vitest";
import { DEMO_SCENARIOS, trafficFor } from "../../src/demo/scenarios.js";
import { vapiAdapter } from "../../src/vapi/adapter.js";
import { toolCallsSchema } from "../../src/vapi/payload.schema.js";

describe("demo scenarios", () => {
  it("has about ten scenarios with unique ids", () => {
    expect(DEMO_SCENARIOS.length).toBeGreaterThanOrEqual(10);
    expect(new Set(DEMO_SCENARIOS.map((s) => s.id)).size).toBe(DEMO_SCENARIOS.length);
  });

  it("turns a scenario into Vapi messages in call order", () => {
    const fixed = DEMO_SCENARIOS.find((s) => s.id === "fixed-during-call")!;
    const traffic = trafficFor(fixed, "demo-x", Date.parse("2026-11-28T10:00:00Z")) as { message: { type: string } }[];
    expect(traffic.map((m) => m.message.type)).toEqual([
      "status-update",
      "tool-calls",
      "tool-calls",
      "language-change-detected",
      "end-of-call-report",
      "status-update",
    ]);
    for (const message of traffic) {
      expect(vapiAdapter.envelope(message)).toMatchObject({ callId: "demo-x" });
      if (message.message.type === "tool-calls") expect(toolCallsSchema.safeParse(message).success).toBe(true);
    }
    expect(vapiAdapter.normalize(traffic[4])).toMatchObject({ durationSec: 95, costMicros: 84_500 });
  });

  it("leaves out the confirmed order when there was no read-back", () => {
    const noReadBack = DEMO_SCENARIOS.find((s) => s.id === "no-read-back")!;
    const report = trafficFor(noReadBack, "c", 0).find(
      (m) => (m as { message: { type: string } }).message.type === "end-of-call-report",
    ) as { message: { analysis: { structuredData: Record<string, unknown> } } };
    expect(Object.keys(report.message.analysis.structuredData)).toEqual(["requestedOrder"]);
  });
});
