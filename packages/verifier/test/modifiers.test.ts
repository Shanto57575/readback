import { describe, expect, it } from "vitest";
import { resolveModifiers } from "../src/modifiers.js";
import type { MenuItem } from "../src/types.js";
import { chickenBurger, coke } from "./fixtures/small-menu.js";

const codes = (item: MenuItem, names: string[]) =>
  resolveModifiers(names, item).findings.map((finding) => finding.code);

describe("resolveModifiers", () => {
  it("returns sorted ids and the summed price delta", () => {
    const result = resolveModifiers(["no onion", "extra cheese"], chickenBurger);
    expect(result).toEqual({
      modifierIds: ["mod-extra-cheese", "mod-no-onion"],
      priceDelta: 4000,
      findings: [],
    });
  });

  it("counts the same modifier said twice once", () => {
    const result = resolveModifiers(["extra cheese", "Extra Cheese!"], chickenBurger);
    expect(result.modifierIds).toEqual(["mod-extra-cheese"]);
    expect(result.priceDelta).toBe(4000);
  });

  it("flags a modifier from another item as INVALID_MODIFIER", () => {
    const result = resolveModifiers(["large", "extra cheese"], coke);
    expect(result.findings).toEqual([
      expect.objectContaining({
        code: "INVALID_MODIFIER",
        evidence: { item: "Coke", modifier: "extra cheese", reason: "not_on_item" },
      }),
    ]);
    expect(result.modifierIds).toEqual(["mod-coke-large"]);
  });

  it("flags a missing required group", () => {
    const [finding] = resolveModifiers([], coke).findings;
    expect(finding).toMatchObject({
      code: "MISSING_REQUIRED_MODIFIER",
      evidence: { item: "Coke", group: "Size", minSelect: 1, selected: 0 },
    });
  });

  it("does not require optional groups", () => {
    expect(codes(chickenBurger, [])).toEqual([]);
  });

  it("flags too many picks in one group", () => {
    const [finding] = resolveModifiers(["small", "large"], coke).findings;
    expect(finding).toMatchObject({
      code: "INVALID_MODIFIER",
      evidence: { reason: "too_many_in_group", maxSelect: 1, selected: 2 },
    });
  });

  it("flags an unavailable modifier but keeps it", () => {
    const item: MenuItem = {
      ...coke,
      modifierGroups: coke.modifierGroups.map((group) => ({
        ...group,
        modifiers: group.modifiers.map((m) => (m.id === "mod-coke-large" ? { ...m, available: false } : m)),
      })),
    };
    const result = resolveModifiers(["large"], item);
    expect(result.findings.map((f) => f.evidence["reason"])).toEqual(["unavailable"]);
    expect(result.modifierIds).toEqual(["mod-coke-large"]);
  });

  it("flags a review-band fuzzy modifier as LOW_MATCH_CONFIDENCE", () => {
    const result = resolveModifiers(["xtra chese"], chickenBurger);
    expect(result.modifierIds).toEqual(["mod-extra-cheese"]);
    expect(result.findings[0]).toMatchObject({
      code: "LOW_MATCH_CONFIDENCE",
      evidence: { kind: "modifier", input: "xtra chese", matched: "Extra Cheese" },
    });
  });
});
