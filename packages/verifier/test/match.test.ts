import { describe, expect, it } from "vitest";
import { ACCEPT, REVIEW, matchItem, matchModifier } from "../src/match.js";
import type { Menu } from "../src/types.js";
import { boundaryMenu, chickenBurger, coke, smallMenu } from "./fixtures/small-menu.js";

describe("thresholds", () => {
  it("are the documented constants", () => {
    expect(ACCEPT).toBe(0.85);
    expect(REVIEW).toBe(0.7);
  });
});

describe("matchItem", () => {
  it("matches an English alias exactly, ignoring case and punctuation", () => {
    expect(matchItem("Chicken-Burger!", smallMenu)).toEqual({
      item: chickenBurger,
      confidence: 1,
      via: "alias",
    });
  });

  it("matches a Bangla-script alias", () => {
    expect(matchItem("চিকেন বার্গার", smallMenu)?.item.id).toBe("item-chicken-burger");
    expect(matchItem("কোক", smallMenu)?.item.id).toBe("item-coke");
  });

  it("matches a Banglish alias", () => {
    expect(matchItem("Murgir Burger", smallMenu)).toMatchObject({
      item: { id: "item-chicken-burger" },
      via: "alias",
    });
  });

  it("matches the item name exactly when no alias is listed", () => {
    const menu: Menu = { items: [{ ...coke, aliases: [] }] };
    expect(matchItem("COKE", menu)).toMatchObject({ confidence: 1, via: "alias" });
  });

  it("prefers an exact alias over an exact name of another item", () => {
    const decoy = { ...coke, id: "item-decoy", name: "Murgir Burger", aliases: [] };
    const menu: Menu = { items: [decoy, chickenBurger] };
    expect(matchItem("murgir burger", menu)?.item.id).toBe("item-chicken-burger");
  });

  it("falls back to a fuzzy match on a typo", () => {
    const match = matchItem("chiken burgr", smallMenu);
    expect(match).toMatchObject({ item: { id: "item-chicken-burger" }, via: "fuzzy" });
    expect(match?.confidence).toBeGreaterThanOrEqual(ACCEPT);
  });

  it("returns a review-band fuzzy match with its confidence", () => {
    const match = matchItem("chikn brgr", smallMenu);
    expect(match?.item.id).toBe("item-chicken-burger");
    expect(match?.confidence).toBeGreaterThanOrEqual(REVIEW);
    expect(match?.confidence).toBeLessThan(ACCEPT);
  });

  it("returns null for an unknown item", () => {
    expect(matchItem("pizza", smallMenu)).toBeNull();
  });

  it("returns null for an empty or punctuation-only name", () => {
    expect(matchItem("", smallMenu)).toBeNull();
    expect(matchItem(" ?! ", smallMenu)).toBeNull();
  });

  it("accepts a fuzzy score exactly at REVIEW", () => {
    expect(matchItem("abcdefgxyz", boundaryMenu)?.confidence).toBe(0.7); // 3 of 10 differ
  });

  it("rejects a fuzzy score just under REVIEW", () => {
    expect(matchItem("abcdefwxyz", boundaryMenu)).toBeNull(); // 4 of 10 differ: 0.6
  });

  it("picks the first item in the menu on a fuzzy tie", () => {
    const first = { ...coke, id: "first", name: "abcdefghij", aliases: [] };
    const second = { ...coke, id: "second", name: "abcdefghik", aliases: [] };
    const menu: Menu = { items: [first, second] };
    expect(matchItem("abcdefghiz", menu)?.item.id).toBe("first"); // both 0.9
  });
});

describe("matchModifier", () => {
  it("matches a modifier of the item by exact name", () => {
    expect(matchModifier("extra cheese", chickenBurger)).toMatchObject({
      modifier: { id: "mod-extra-cheese" },
      group: { id: "group-burger-extras" },
      confidence: 1,
      via: "alias",
    });
  });

  it("matches a modifier fuzzily", () => {
    expect(matchModifier("xtra chese", chickenBurger)).toMatchObject({
      modifier: { id: "mod-extra-cheese" },
      via: "fuzzy",
    });
  });

  it("only looks within the item's own groups", () => {
    expect(matchModifier("extra cheese", coke)).toBeNull();
    expect(matchModifier("large", coke)?.modifier.id).toBe("mod-coke-large");
  });

  it("returns null for an empty name", () => {
    expect(matchModifier("", chickenBurger)).toBeNull();
  });

  it("matches a modifier by an exact alias, in Banglish or Bengali script", () => {
    for (const said of ["boro", "Boro", "বড়"]) {
      expect(matchModifier(said, coke)).toMatchObject({ modifier: { id: "mod-coke-large" }, confidence: 1, via: "alias" });
    }
  });

  it("matches a modifier alias fuzzily", () => {
    expect(matchModifier("boroo", coke)).toMatchObject({ modifier: { id: "mod-coke-large" }, via: "fuzzy" });
  });

  it("only looks at the aliases of this item's modifiers", () => {
    expect(matchModifier("boro", chickenBurger)).toBeNull();
  });
});
