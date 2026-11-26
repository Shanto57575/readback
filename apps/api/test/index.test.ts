import { describe, expect, it } from "vitest";
import { PACKAGE_NAME } from "../src/index.js";

describe("@readback/api", () => {
  it("exports its package name", () => {
    expect(PACKAGE_NAME).toBe("@readback/api");
  });
});
