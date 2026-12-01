import { describe, expect, it } from "vitest";
import { isRawBodyPath } from "../../src/app.js";
import { mergeStatus } from "../../src/processing/call-upsert.js";
import { majorToMinor } from "../../src/processing/money.js";
import { buildSnapshots } from "../../src/processing/snapshots.js";
import type { NormalizedCall } from "../../src/vapi/types.js";
import { testLogger } from "../helpers/app.js";

describe("mergeStatus", () => {
  it("moves forward and never back", () => {
    expect(mergeStatus("queued", "in-progress")).toBe("in-progress");
    expect(mergeStatus("ended", "in-progress")).toBe("ended");
    expect(mergeStatus("ended", "ended")).toBe("ended");
  });

  it("starts from the first status seen", () => {
    expect(mergeStatus(undefined, "ringing")).toBe("ringing");
    expect(mergeStatus("unknown", "queued")).toBe("queued");
    expect(mergeStatus(undefined, undefined)).toBe("unknown");
    expect(mergeStatus("ringing", undefined)).toBe("ringing");
  });
});

describe("majorToMinor", () => {
  it("converts spoken totals to minor units", () => {
    expect(majorToMinor(560, "BDT")).toBe(56000);
    expect(majorToMinor(12.5, "USD")).toBe(1250);
    expect(majorToMinor(0.1 + 0.2, "USD")).toBe(30); // rounding hides the float error
    expect(majorToMinor(500, "JPY")).toBe(500);
  });

  it("rejects negative and non-finite amounts", () => {
    expect(majorToMinor(-1, "BDT")).toBeNull();
    expect(majorToMinor(Number.NaN, "BDT")).toBeNull();
  });
});

describe("buildSnapshots", () => {
  const event = (structuredData?: Record<string, unknown>): NormalizedCall => ({
    eventType: "end-of-call-report",
    providerCallId: "c",
    structuredData,
    structuredDataSource: structuredData ? "structured_output" : undefined,
    raw: {},
  });
  const order = { lines: [{ name: "coke", quantity: 1, modifiers: ["regular"] }] };
  const noTools = { quote: null, ticket: null };
  const line = { menuItemId: "i", name: "Coke", quantity: 2, modifierIds: ["m"], modifierNames: ["Large"], unitPrice: 1, lineTotal: 2, matchConfidence: 1 };

  it("builds requested and confirmed with the stated total", () => {
    const snapshots = buildSnapshots(event({ requestedOrder: order, confirmedOrder: order, confirmedTotal: 40 }), "BDT", noTools, testLogger);
    expect(snapshots.requested).toEqual({ order, source: "structured_output" });
    expect(snapshots.confirmed).toEqual({ order: { ...order, statedTotal: 4000 }, source: "structured_output" });
    expect(snapshots.sent).toBeUndefined();
  });

  it("builds sent from ticket lines with menu names", () => {
    const snapshots = buildSnapshots(event(), "BDT", { quote: null, ticket: [line] }, testLogger);
    expect(snapshots).toEqual({
      sent: { order: { lines: [{ name: "Coke", quantity: 2, modifiers: ["Large"] }] }, source: "tool_call" },
    });
  });

  it("uses the check_order quote as confirmed, with the total the agent said", () => {
    const misheard = { lines: [{ name: "বট কোক", quantity: 2, modifiers: [] }] };
    const data = { requestedOrder: order, confirmedOrder: misheard, confirmedTotal: 50 };
    const snapshots = buildSnapshots(event(data), "BDT", { quote: [line], ticket: null }, testLogger);
    expect(snapshots.confirmed).toEqual({
      order: { lines: [{ name: "Coke", quantity: 2, modifiers: ["Large"] }], statedTotal: 5000 },
      source: "tool_call",
    });
    expect(snapshots.requested?.source).toBe("structured_output");
  });

  it("skips missing, malformed or untotalled parts", () => {
    expect(buildSnapshots(event(), "BDT", noTools, testLogger)).toEqual({});
    const snapshots = buildSnapshots(event({ requestedOrder: { lines: 3 }, confirmedOrder: order, confirmedTotal: "40" }), "BDT", noTools, testLogger);
    expect(snapshots.requested).toBeUndefined();
    expect(snapshots.confirmed?.order.statedTotal).toBeUndefined();
  });
});

describe("isRawBodyPath", () => {
  it("covers the webhook and tool routes only", () => {
    expect(isRawBodyPath("/api/webhooks/vapi/abc")).toBe(true);
    expect(isRawBodyPath("/api/vapi/abc/tools")).toBe(true);
    expect(isRawBodyPath("/api/vapi/abc/tools/x")).toBe(false);
    expect(isRawBodyPath("/api/menu")).toBe(false);
  });
});
