import { describe, expect, it } from "vitest";
import { compareOrders } from "../src/compare.js";
import type { ResolvedLine } from "../src/types.js";

const resolved = (menuItemId: string, quantity: number, modifierIds: string[] = []): ResolvedLine => ({
  menuItemId,
  name: menuItemId.toUpperCase(),
  quantity,
  modifierIds,
  unitPrice: 100,
  lineTotal: 100 * quantity,
  matchConfidence: 1,
});

describe("compareOrders", () => {
  it("finds nothing when both orders match", () => {
    const order = [resolved("burger", 2), resolved("coke", 1, ["large"])];
    expect(compareOrders(order, [...order].reverse(), ["confirmed", "sent"])).toEqual([]);
  });

  it("reports a quantity change with both values", () => {
    const findings = compareOrders([resolved("burger", 3)], [resolved("burger", 2)], ["confirmed", "sent"]);
    expect(findings).toEqual([
      {
        code: "SENT_DIFFERS_FROM_CONFIRMED",
        severity: "high",
        message: "BURGER: confirmed 3, sent 2",
        evidence: { key: "burger|", name: "BURGER", change: "quantity_changed", confirmed: 3, sent: 2 },
      },
    ]);
  });

  it("reports added and removed lines", () => {
    const findings = compareOrders([resolved("burger", 1)], [resolved("fries", 1)], ["requested", "confirmed"]);
    expect(findings.map((f) => f.code)).toEqual([
      "CONFIRMED_DIFFERS_FROM_REQUESTED",
      "CONFIRMED_DIFFERS_FROM_REQUESTED",
    ]);
    expect(findings.map((f) => f.evidence)).toEqual([
      { key: "burger|", name: "BURGER", change: "removed", requested: 1, confirmed: 0 },
      { key: "fries|", name: "FRIES", change: "added", requested: 0, confirmed: 1 },
    ]);
  });

  it("treats different modifiers as different lines", () => {
    const findings = compareOrders([resolved("coke", 1, ["small"])], [resolved("coke", 1, ["large"])], ["confirmed", "sent"]);
    expect(findings.map((f) => f.evidence["change"])).toEqual(["removed", "added"]);
  });

  it("sums unmerged lines with the same key before comparing", () => {
    const findings = compareOrders([resolved("burger", 1), resolved("burger", 1)], [resolved("burger", 2)], ["confirmed", "sent"]);
    expect(findings).toEqual([]);
  });

  it("finds nothing for two empty orders", () => {
    expect(compareOrders([], [], ["requested", "confirmed"])).toEqual([]);
  });
});
