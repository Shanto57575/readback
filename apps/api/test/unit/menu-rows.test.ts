import { menuImportSchema } from "@readback/shared";
import dhakaMenu from "@readback/shared/fixtures/dhaka-burger-house.menu.json" with { type: "json" };
import { matchItem, type Menu } from "@readback/verifier";
import { describe, expect, it } from "vitest";
import { buildMenuRows } from "../../src/menu/menu-rows.js";

const coke = { name: "Coke", category: "Drinks", basePrice: 4000, aliases: ["coca cola"] };
const build = (...items: object[]) => buildMenuRows("r1", menuImportSchema.parse({ items }));

describe("buildMenuRows", () => {
  it("links children to parents and stores normalized aliases", () => {
    const rows = build({
      ...coke,
      aliases: ["Coca-Cola!"],
      modifierGroups: [{ name: "Size", required: true, modifiers: [{ name: "Large" }] }],
    });
    const itemId = rows.items[0]?.id;
    expect(rows.items[0]).toMatchObject({ restaurantId: "r1", name: "Coke" });
    expect(rows.aliases).toEqual([
      { restaurantId: "r1", menuItemId: itemId, alias: "Coca-Cola!", normalized: "coca cola" },
    ]);
    expect(rows.groups[0]?.menuItemId).toBe(itemId);
    expect(rows.modifiers[0]).toMatchObject({ groupId: rows.groups[0]?.id, name: "Large" });
  });

  it("numbers items, groups and modifiers in file order", () => {
    const sizes = { name: "Size", modifiers: [{ name: "Regular" }, { name: "Large" }] };
    const rows = build(
      { ...coke, modifierGroups: [sizes] },
      { ...coke, name: "Sprite", aliases: [] },
    );
    expect(rows.items.map((item) => item.position)).toEqual([0, 1]);
    expect(rows.groups.map((group) => group.position)).toEqual([0]);
    expect(rows.modifiers.map((modifier) => modifier.position)).toEqual([0, 1]);
  });

  it("rejects two aliases that normalize to the same text", () => {
    const pepsi = { ...coke, name: "Pepsi", aliases: ["Coca-Cola"] };
    expect(() => build(coke, pepsi)).toThrow(
      expect.objectContaining({ status: 409, code: "DUPLICATE_ALIAS" }),
    );
  });

  it("rejects two item names that normalize to the same text", () => {
    expect(() => build(coke, { ...coke, name: "COKE!", aliases: [] })).toThrow(
      expect.objectContaining({ code: "DUPLICATE_ITEM" }),
    );
  });

  it("rejects an alias with no letters or digits", () => {
    expect(() => build({ ...coke, aliases: ["?!"] })).toThrow(
      expect.objectContaining({ status: 400 }),
    );
  });
});

describe("Dhaka Burger House aliases", () => {
  const file = menuImportSchema.parse(dhakaMenu);
  const menu: Menu = {
    items: file.items.map((item) => ({ ...item, id: item.name, modifierGroups: [] })),
  };

  it("are accepted by the import", () => {
    expect(buildMenuRows("r1", file).items).toHaveLength(12);
  });

  it("each match their own item", () => {
    for (const item of file.items) {
      for (const alias of [item.name, ...item.aliases]) {
        expect(matchItem(alias, menu), alias).toMatchObject({
          item: { name: item.name },
          confidence: 1,
        });
      }
    }
  });
});
