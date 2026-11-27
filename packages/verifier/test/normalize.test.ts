import { describe, expect, it } from "vitest";
import { normalizeText } from "../src/normalize.js";

describe("normalizeText", () => {
  it("lowercases, trims and collapses whitespace", () => {
    expect(normalizeText("  Chicken   Burger \t\n")).toBe("chicken burger");
  });

  it("turns punctuation and symbols into spaces", () => {
    expect(normalizeText("Coca-Cola!")).toBe("coca cola");
    expect(normalizeText("Fries (large), please.")).toBe("fries large please");
    expect(normalizeText("extra cheese +40")).toBe("extra cheese 40");
  });

  it("converts Bangla digits to ASCII digits", () => {
    expect(normalizeText("০১২৩৪৫৬৭৮৯")).toBe("0123456789");
    expect(normalizeText("২টা বার্গার")).toBe("2টা বার্গার");
  });

  it("keeps Bangla letters and vowel signs, and strips the danda", () => {
    expect(normalizeText("চিকেন বার্গার।")).toBe("চিকেন বার্গার");
  });

  it("gives the same result for composed and decomposed Bangla", () => {
    const composed = "কো"; // কো with the single vowel sign ো
    const decomposed = "কো"; // ক + ে + া
    expect(normalizeText(decomposed)).toBe(normalizeText(composed));
  });

  it("handles mixed Banglish, Bangla and English", () => {
    expect(normalizeText("২ ta Murgir-Burger, ar ekta কোক!")).toBe(
      "2 ta murgir burger ar ekta কোক",
    );
  });

  it("returns an empty string for punctuation only", () => {
    expect(normalizeText(" ...!? ")).toBe("");
  });
});
