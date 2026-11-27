import { describe, expect, it } from "vitest";
import dhakaMenu from "../fixtures/dhaka-burger-house.menu.json" with { type: "json" };
import { menuImportSchema, type MenuImport } from "../src/index.js";

const minimalItem = { name: "Coke", category: "Drinks", basePrice: 4000 };

describe("menuImportSchema", () => {
  it("fills in defaults", () => {
    expect(menuImportSchema.parse({ items: [minimalItem] }).items[0]).toEqual({
      ...minimalItem,
      available: true,
      aliases: [],
      modifierGroups: [],
    });
  });

  it("rejects an empty menu", () => {
    expect(menuImportSchema.safeParse({ items: [] }).success).toBe(false);
  });

  it("rejects a misspelled field", () => {
    const result = menuImportSchema.safeParse({ items: [{ ...minimalItem, avaliable: false }] });
    expect(result.success).toBe(false);
  });

  it("rejects a group without modifiers or with an impossible range", () => {
    const parse = (group: object) =>
      menuImportSchema.safeParse({ items: [{ ...minimalItem, modifierGroups: [group] }] }).success;
    expect(parse({ name: "Size", modifiers: [] })).toBe(false);
    expect(parse({ name: "Size", minSelect: 2, modifiers: [{ name: "Large" }] })).toBe(false);
  });
});

describe("Dhaka Burger House menu file", () => {
  const menu: MenuImport = menuImportSchema.parse(dhakaMenu);
  const find = (name: string) => menu.items.find((item) => item.name === name);

  it("has 12 items across burgers, fries, drinks and a combo", () => {
    expect(menu.items).toHaveLength(12);
    expect([...new Set(menu.items.map((item) => item.category))]).toEqual([
      "Burgers",
      "Fries",
      "Drinks",
      "Combos",
    ]);
  });

  it("requires a size on every drink and fries", () => {
    const sized = menu.items.filter((item) => ["Drinks", "Fries"].includes(item.category));
    expect(sized).toHaveLength(5);
    for (const item of sized) {
      expect(item.modifierGroups[0]).toMatchObject({ name: "Size", required: true });
    }
  });

  it("offers extra cheese +40.00 and no onion for free", () => {
    expect(find("Chicken Burger")?.modifierGroups[0]?.modifiers).toMatchObject([
      { name: "Extra Cheese", priceDelta: 4000 },
      { name: "No Onion", priceDelta: 0 },
    ]);
  });

  it("has exactly one unavailable item", () => {
    expect(menu.items.filter((item) => !item.available).map((item) => item.name)).toEqual([
      "Veggie Burger",
    ]);
  });

  it("has English, Bangla and Banglish aliases", () => {
    expect(find("Chicken Burger")?.aliases).toEqual(
      expect.arrayContaining(["chicken burger", "চিকেন বার্গার", "murgir burger"]),
    );
    expect(find("Coke")?.aliases).toEqual(expect.arrayContaining(["coke", "coca cola", "কোক"]));
    for (const item of menu.items) {
      expect(item.aliases.some((alias) => /[ঀ-৿]/.test(alias))).toBe(true);
    }
  });
});
