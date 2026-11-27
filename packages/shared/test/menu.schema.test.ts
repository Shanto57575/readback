import { describe, expect, it } from "vitest";
import {
  createGroupSchema,
  createItemSchema,
  createModifierSchema,
  updateGroupSchema,
  updateItemSchema,
  updateModifierSchema,
} from "../src/index.js";

const item = { name: " Coke ", category: "Drinks", basePrice: 4000 };

describe("item schemas", () => {
  it("trims names and defaults to available", () => {
    expect(createItemSchema.parse(item)).toEqual({
      name: "Coke",
      category: "Drinks",
      basePrice: 4000,
      available: true,
    });
  });

  it.each([40.5, -1, "4000", 100_000_001])("rejects basePrice %s", (basePrice) => {
    expect(createItemSchema.safeParse({ ...item, basePrice }).success).toBe(false);
  });

  it("rejects an empty name", () => {
    expect(createItemSchema.safeParse({ ...item, name: "  " }).success).toBe(false);
  });

  it("never takes a restaurantId from the body", () => {
    expect(createItemSchema.parse({ ...item, restaurantId: "other" })).not.toHaveProperty(
      "restaurantId",
    );
  });

  it("adds no defaults on update", () => {
    expect(updateItemSchema.parse({})).toEqual({});
    expect(updateModifierSchema.parse({})).toEqual({});
    expect(updateGroupSchema.parse({})).toEqual({});
  });
});

describe("group schemas", () => {
  it("defaults to optional, choose up to one", () => {
    expect(createGroupSchema.parse({ name: "Size" })).toEqual({
      name: "Size",
      required: false,
      minSelect: 0,
      maxSelect: 1,
    });
  });

  it("explains a bad range on every schema that checks it", () => {
    const range = { name: "S", minSelect: 2, maxSelect: 1 };
    for (const schema of [createGroupSchema, updateGroupSchema]) {
      expect(schema.safeParse(range).error?.issues[0]).toMatchObject({
        path: ["minSelect"],
        message: "must not exceed maxSelect",
      });
    }
  });

  it("rejects minSelect above maxSelect and maxSelect 0", () => {
    expect(createGroupSchema.safeParse({ name: "S", minSelect: 2, maxSelect: 1 }).success).toBe(
      false,
    );
    expect(updateGroupSchema.safeParse({ minSelect: 3, maxSelect: 2 }).success).toBe(false);
    expect(createGroupSchema.safeParse({ name: "S", maxSelect: 0 }).success).toBe(false);
  });
});

describe("modifier schemas", () => {
  it("allows a negative price delta but not a float", () => {
    expect(createModifierSchema.parse({ name: "No Bun", priceDelta: -500 }).priceDelta).toBe(-500);
    expect(createModifierSchema.safeParse({ name: "x", priceDelta: 0.5 }).success).toBe(false);
  });
});
