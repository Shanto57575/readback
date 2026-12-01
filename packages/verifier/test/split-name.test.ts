import { describe, expect, it } from "vitest";
import { resolveOrder } from "../src/resolve.js";
import { moveModifierOutOfName } from "../src/split-name.js";
import { smallMenu } from "./fixtures/small-menu.js";

const line = (name: string, modifiers: string[] = []) => ({ name, quantity: 1, modifiers });

describe("moveModifierOutOfName", () => {
  it.each([
    ["বড় কোক", "কোক", ["বড়"]],
    ["large coke", "coke", ["large"]],
    ["coke large", "coke", ["large"]],
    ["boro coca cola", "coca cola", ["boro"]],
    ["chicken burger extra cheese", "chicken burger", ["extra cheese"]],
  ])("%s -> %s + %j", (name, item, modifiers) => {
    expect(moveModifierOutOfName(line(name), smallMenu)).toEqual(line(item, modifiers));
  });

  it("keeps the modifiers that were already there", () => {
    expect(moveModifierOutOfName(line("chicken burger no onion", ["extra cheese"]), smallMenu)).toEqual(
      line("chicken burger", ["extra cheese", "no onion"]),
    );
  });

  it("leaves exact names, unknown items and modifiers of other items alone", () => {
    for (const name of ["coke", "Chicken Burger", "large pizza", "extra cheese coke", "large"]) {
      expect(moveModifierOutOfName(line(name), smallMenu)).toEqual(line(name));
    }
  });
});

describe("resolveOrder with a modifier inside the name", () => {
  it("prices 'বড় কোক' as a large Coke with no findings", () => {
    const result = resolveOrder({ lines: [line("বড় কোক")] }, smallMenu);
    expect(result.findings).toEqual([]);
    expect(result.lines).toEqual([expect.objectContaining({ name: "Coke", modifierIds: ["mod-coke-large"], lineTotal: 8000 })]);
  });
});
