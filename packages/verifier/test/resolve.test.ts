import { describe, expect, it } from "vitest";
import { lineKey, resolveOrder } from "../src/resolve.js";
import type { ExtractedLine, Menu } from "../src/types.js";
import { beefBurger, smallMenu } from "./fixtures/small-menu.js";

const line = (name: string, quantity = 1, modifiers: string[] = []): ExtractedLine => ({
  name,
  quantity,
  modifiers,
});
const codesOf = (lines: ExtractedLine[], menu: Menu = smallMenu, statedTotal?: number) =>
  resolveOrder({ lines, statedTotal }, menu).findings.map((finding) => finding.code);

describe("resolveOrder: pricing", () => {
  it("prices a clean order in integer minor units", () => {
    const result = resolveOrder(
      { lines: [line("chicken burger", 2, ["extra cheese"]), line("coke", 1, ["large"])] },
      smallMenu,
    );
    expect(result.findings).toEqual([]);
    expect(result.lines).toEqual([
      {
        menuItemId: "item-chicken-burger",
        name: "Chicken Burger",
        quantity: 2,
        modifierIds: ["mod-extra-cheese"],
        unitPrice: 36000,
        lineTotal: 72000,
        matchConfidence: 1,
      },
      {
        menuItemId: "item-coke",
        name: "Coke",
        quantity: 1,
        modifierIds: ["mod-coke-large"],
        unitPrice: 8000,
        lineTotal: 8000,
        matchConfidence: 1,
      },
    ]);
  });

  it("accepts a correct stated total", () => {
    expect(codesOf([line("beef burger", 2)], smallMenu, 76000)).toEqual([]);
  });

  it("flags a wrong stated total with both values", () => {
    const result = resolveOrder({ lines: [line("beef burger", 2)], statedTotal: 70000 }, smallMenu);
    expect(result.findings).toEqual([
      expect.objectContaining({
        code: "PRICE_MISMATCH",
        evidence: { statedTotal: 70000, computedTotal: 76000 },
      }),
    ]);
  });
});

describe("resolveOrder: item problems", () => {
  it("flags an unknown item and leaves it out of the lines", () => {
    const result = resolveOrder({ lines: [line("pizza"), line("beef burger")] }, smallMenu);
    expect(result.findings.map((f) => f.code)).toEqual(["UNKNOWN_ITEM"]);
    expect(result.findings[0]?.evidence).toEqual({ name: "pizza" });
    expect(result.lines.map((l) => l.menuItemId)).toEqual(["item-beef-burger"]);
  });

  it("flags an unavailable item but keeps the line", () => {
    const menu: Menu = { items: [{ ...beefBurger, available: false }] };
    const result = resolveOrder({ lines: [line("beef burger")] }, menu);
    expect(result.findings.map((f) => f.code)).toEqual(["UNAVAILABLE_ITEM"]);
    expect(result.lines).toHaveLength(1);
  });

  it("flags a review-band fuzzy item match", () => {
    const result = resolveOrder({ lines: [line("chikn brgr")] }, smallMenu);
    expect(result.findings[0]).toMatchObject({
      code: "LOW_MATCH_CONFIDENCE",
      evidence: { kind: "item", input: "chikn brgr", matched: "Chicken Burger" },
    });
    expect(result.lines[0]?.matchConfidence).toBeLessThan(0.85);
  });

  it("passes on modifier findings", () => {
    expect(codesOf([line("coke")])).toEqual(["MISSING_REQUIRED_MODIFIER"]);
  });
});

describe("resolveOrder: quantities", () => {
  it.each([0, -1, 1.5, 21, 50])("flags quantity %s once", (quantity) => {
    expect(codesOf([line("beef burger", quantity)])).toEqual(["QTY_OUT_OF_RANGE"]);
  });

  it("accepts 1 and 20", () => {
    expect(codesOf([line("beef burger", 1)])).toEqual([]);
    expect(codesOf([line("beef burger", 20)])).toEqual([]);
  });

  it("charges nothing for a meaningless quantity, but charges a large one", () => {
    const [zero] = resolveOrder({ lines: [line("beef burger", -1)] }, smallMenu).lines;
    const [fifty] = resolveOrder({ lines: [line("beef burger", 50)] }, smallMenu).lines;
    expect(zero?.lineTotal).toBe(0);
    expect(fifty?.lineTotal).toBe(1_900_000);
  });

  it("flags a merged total above the maximum", () => {
    expect(codesOf([line("beef burger", 15), line("beef burger", 15)])).toEqual(["QTY_OUT_OF_RANGE"]);
  });
});

describe("resolveOrder: merging", () => {
  it("merges lines with the same item and modifiers", () => {
    const result = resolveOrder(
      { lines: [line("chicken burger", 1, ["extra cheese"]), line("murgir burger", 2, ["Extra cheese"])] },
      smallMenu,
    );
    expect(result.findings).toEqual([]);
    expect(result.lines).toHaveLength(1);
    expect(result.lines[0]).toMatchObject({ quantity: 3, lineTotal: 108000 });
  });

  it("keeps the lowest match confidence when merging", () => {
    const result = resolveOrder({ lines: [line("chicken burger"), line("chikn brgr")] }, smallMenu);
    expect(result.lines[0]?.matchConfidence).toBeLessThan(1);
  });

  it("does not merge the same item with different modifiers", () => {
    const result = resolveOrder(
      { lines: [line("chicken burger", 1, ["extra cheese"]), line("chicken burger", 1)] },
      smallMenu,
    );
    expect(result.lines.map((l) => l.unitPrice)).toEqual([36000, 32000]);
  });
});

describe("lineKey", () => {
  it("is the item id plus sorted modifier ids", () => {
    expect(lineKey({ menuItemId: "i", modifierIds: ["b", "a"] })).toBe("i|a,b");
    expect(lineKey({ menuItemId: "i", modifierIds: [] })).toBe("i|");
  });
});
