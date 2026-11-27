import { describe, expect, it } from "vitest";
import { levenshtein, similarity } from "../src/similarity.js";

describe("levenshtein", () => {
  it("is 0 for equal strings", () => {
    expect(levenshtein("burger", "burger")).toBe(0);
    expect(levenshtein("", "")).toBe(0);
  });

  it("counts insertions, deletions and substitutions", () => {
    expect(levenshtein("", "abc")).toBe(3);
    expect(levenshtein("abc", "")).toBe(3);
    expect(levenshtein("kitten", "sitting")).toBe(3);
    expect(levenshtein("chicken", "chiken")).toBe(1);
  });

  it("is symmetric", () => {
    expect(levenshtein("burger", "burgr")).toBe(levenshtein("burgr", "burger"));
  });

  it("counts Bangla by code point", () => {
    // কোক is three code points: ক, ো, ক. Dropping the vowel sign is one edit.
    expect(levenshtein("কোক", "কক")).toBe(1);
    expect(levenshtein("বার্গার", "বার্গার")).toBe(0);
  });

  it("applies NFC first, so decomposed Bangla equals composed Bangla", () => {
    expect(levenshtein("কো", "কো")).toBe(0);
  });

  it("counts a character outside the BMP as one edit", () => {
    expect(levenshtein("burger🍔", "burger")).toBe(1);
  });
});

describe("similarity", () => {
  it("is 1 for equal strings, including two empty strings", () => {
    expect(similarity("coke", "coke")).toBe(1);
    expect(similarity("", "")).toBe(1);
  });

  it("is 0 when nothing matches", () => {
    expect(similarity("abc", "xyz")).toBe(0);
    expect(similarity("", "abc")).toBe(0);
  });

  it("is 1 - distance / longer length", () => {
    expect(similarity("chicken burger", "chiken burger")).toBe(0.9286); // 1 - 1/14
  });

  it("lands exactly on threshold values instead of float noise", () => {
    expect(similarity("abcdefghij", "abcdefgxyz")).toBe(0.7); // 1 - 3/10
    expect(similarity("abcdefghijklmnopqrst", "abcdefghijklmnopqxyz")).toBe(0.85); // 1 - 3/20
  });

  it("works on Bangla strings", () => {
    expect(similarity("বার্গার", "বার্গার")).toBe(1);
    expect(similarity("চিকেন বার্গার", "চিকেন বার্গর")).toBeGreaterThan(0.9);
  });
});
