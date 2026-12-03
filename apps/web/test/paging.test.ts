import { describe, expect, it } from "vitest";
import { pageList, rangeText } from "../src/lib/paging";

describe("pageList", () => {
  it.each([
    [1, 1, [1]],
    [1, 3, [1, 2, 3]],
    [1, 9, [1, 2, "gap", 9]],
    [5, 12, [1, "gap", 4, 5, 6, "gap", 12]],
    [3, 9, [1, 2, 3, 4, "gap", 9]],
    [9, 9, [1, "gap", 8, 9]],
  ])("page %i of %i", (page, count, expected) => {
    expect(pageList(page, count)).toEqual(expected);
  });
});

describe("rangeText", () => {
  it("says which rows are shown", () => {
    expect(rangeText(1, 20, 183)).toBe("1–20 of 183");
    expect(rangeText(10, 20, 183)).toBe("181–183 of 183");
    expect(rangeText(1, 20, 0)).toBe("0 of 0");
  });
});
