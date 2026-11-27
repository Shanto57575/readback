import { describe, expect, it } from "vitest";
import { MAX_QTY_PER_LINE, dedupeFindings, makeFinding, sortBySeverity } from "../src/findings.js";

describe("makeFinding", () => {
  it("sets the severity from the code", () => {
    expect(makeFinding("UNKNOWN_ITEM", "m", {}).severity).toBe("high");
    expect(makeFinding("INVALID_MODIFIER", "m", {}).severity).toBe("medium");
    expect(makeFinding("LOW_MATCH_CONFIDENCE", "m", {}).severity).toBe("low");
  });
});

describe("dedupeFindings", () => {
  it("drops findings with the same code and evidence, keeping order", () => {
    const a = makeFinding("UNKNOWN_ITEM", "first", { name: "pizza" });
    const b = makeFinding("UNKNOWN_ITEM", "second", { name: "pizza" });
    const c = makeFinding("UNKNOWN_ITEM", "third", { name: "pasta" });
    expect(dedupeFindings([a, b, c])).toEqual([a, c]);
  });
});

describe("sortBySeverity", () => {
  it("puts high first, then medium, then low, keeping order within a level", () => {
    const low = makeFinding("LOW_MATCH_CONFIDENCE", "low", {});
    const medium = makeFinding("QTY_OUT_OF_RANGE", "medium", {});
    const high1 = makeFinding("UNKNOWN_ITEM", "high 1", {});
    const high2 = makeFinding("PRICE_MISMATCH", "high 2", {});
    expect(sortBySeverity([low, high1, medium, high2])).toEqual([high1, high2, medium, low]);
  });
});

it("MAX_QTY_PER_LINE defaults to 20", () => {
  expect(MAX_QTY_PER_LINE).toBe(20);
});
