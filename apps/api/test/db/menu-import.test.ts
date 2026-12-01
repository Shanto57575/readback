import { menuImportSchema } from "@readback/shared";
import { beforeAll, describe, expect, it } from "vitest";
import { importMenu } from "../../src/menu/import-menu.js";
import { getTestPrisma } from "../helpers/db.js";

const menuOf = (...names: string[]) =>
  menuImportSchema.parse({
    items: names.map((name) => ({
      name,
      category: "Test",
      basePrice: 1000,
      aliases: [`${name}-Alias`],
      modifierGroups: [
        { name: "Size", required: true, minSelect: 1, modifiers: [{ name: "Large", priceDelta: 5, aliases: ["boro"] }] },
      ],
    })),
  });

async function createRestaurant(name: string): Promise<string> {
  const data = { name, currency: "BDT", timezone: "Asia/Dhaka" };
  return (await getTestPrisma().restaurant.create({ data })).id;
}

const itemsOf = (restaurantId: string) =>
  getTestPrisma().menuItem.findMany({
    where: { restaurantId },
    include: { aliases: true, modifierGroups: { include: { modifiers: true } } },
    orderBy: { name: "asc" },
  });

describe("importMenu", () => {
  let first: string;
  let second: string;

  beforeAll(async () => {
    first = await createRestaurant("First");
    second = await createRestaurant("Second");
    await importMenu(getTestPrisma(), second, menuOf("Burger"));
  });

  it("creates the full menu tree with normalized aliases", async () => {
    await importMenu(getTestPrisma(), first, menuOf("Burger", "Coke"));

    const items = await itemsOf(first);
    expect(items.map((item) => item.name)).toEqual(["Burger", "Coke"]);
    expect(items[0]).toMatchObject({
      basePrice: 1000,
      available: true,
      aliases: [{ alias: "Burger-Alias", normalized: "burger alias", restaurantId: first }],
      modifierGroups: [
        { name: "Size", required: true, modifiers: [{ name: "Large", priceDelta: 5, aliases: ["boro"] }] },
      ],
    });
  });

  it("replaces the menu without touching another restaurant's", async () => {
    await importMenu(getTestPrisma(), first, menuOf("Fries"));

    expect((await itemsOf(first)).map((item) => item.name)).toEqual(["Fries"]);
    expect((await itemsOf(second)).map((item) => item.name)).toEqual(["Burger"]);
    // Cascades removed the old children: one per restaurant is left.
    expect(await getTestPrisma().menuAlias.count()).toBe(2);
    expect(await getTestPrisma().modifier.count()).toBe(2);
  });

  it("keeps the old menu when the new one is rejected", async () => {
    const bad = menuOf("Water", "water!");
    await expect(importMenu(getTestPrisma(), first, bad)).rejects.toMatchObject({
      code: "DUPLICATE_ITEM",
    });
    expect((await itemsOf(first)).map((item) => item.name)).toEqual(["Fries"]);
  });

  it("rolls back the delete if an insert fails", async () => {
    const menu = menuOf("Tea");
    // A NUL byte passes validation but Postgres refuses to store it.
    menu.items[0]!.modifierGroups[0]!.modifiers[0]!.name = "bad\u0000name";
    await expect(importMenu(getTestPrisma(), first, menu)).rejects.toThrow();
    expect((await itemsOf(first)).map((item) => item.name)).toEqual(["Fries"]);
  });

  it("lets the database refuse a duplicate alias in one restaurant only", async () => {
    const [item] = await itemsOf(first);
    const alias = { menuItemId: item!.id, alias: "x", normalized: "burger alias" };

    await getTestPrisma().menuAlias.create({ data: { ...alias, restaurantId: first } });
    await expect(
      getTestPrisma().menuAlias.create({ data: { ...alias, restaurantId: first } }),
    ).rejects.toMatchObject({ code: "P2002" });
  });
});
