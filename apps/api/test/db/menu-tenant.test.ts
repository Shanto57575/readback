import type { MenuResponse } from "@readback/shared";
import dhakaMenu from "@readback/shared/fixtures/dhaka-burger-house.menu.json" with { type: "json" };
import { beforeAll, describe, expect, it } from "vitest";
import { createTestApp, registerOwner, type Agent } from "../helpers/app.js";
import { getMenu, mutate } from "../helpers/menu.js";

const app = createTestApp();

// Restaurant A imports the demo menu; restaurant B then tries every route against A's ids.
describe("menu import and tenant isolation", () => {
  let ownerA: Agent;
  let ownerB: Agent;
  let restaurantA: string;
  let menuA: MenuResponse;

  beforeAll(async () => {
    const a = await registerOwner(app, "menu-a@example.com");
    ownerA = a.agent;
    restaurantA = a.me.restaurant.id;
    ownerB = (await registerOwner(app, "menu-b@example.com")).agent;

    const res = await mutate(ownerA, "post", "/import", dhakaMenu);
    expect(res.status).toBe(200);
    menuA = res.body as MenuResponse;
  });

  it("returns the imported tree in file order", () => {
    expect(menuA.items.map((item) => item.name)).toEqual(dhakaMenu.items.map((item) => item.name));
    const fries = menuA.items.find((item) => item.name === "French Fries");
    expect(fries?.modifierGroups[0]?.modifiers.map((m) => m.name)).toEqual(["Regular", "Large"]);
  });

  it("rejects an invalid file and keeps the menu", async () => {
    const typo = { items: [{ name: "x", category: "y", basePrice: 1, price: 2 }] };
    expect((await mutate(ownerA, "post", "/import", typo)).status).toBe(400);

    const item = { name: "Same", category: "y", basePrice: 1 };
    const duplicate = await mutate(ownerA, "post", "/import", { items: [item, item] });
    expect(duplicate.status).toBe(409);
    expect(await getMenu(ownerA)).toEqual(menuA);
  });

  it("B sees none of A's menu", async () => {
    expect(await getMenu(ownerB)).toEqual({ items: [] });
  });

  it("B gets 404 on every route that names one of A's rows", async () => {
    const item = menuA.items[0]!;
    const alias = item.aliases[0]!;
    const group = item.modifierGroups[0]!;
    const modifier = group.modifiers[0]!;
    const name = { name: "Hacked" };
    const attempts = [
      ["patch", `/items/${item.id}`, name],
      ["patch", `/items/${item.id}`, { basePrice: 1 }],
      ["patch", `/items/${item.id}/availability`, { available: false }],
      ["delete", `/items/${item.id}`],
      ["post", `/items/${item.id}/aliases`, { alias: "hacked" }],
      ["delete", `/aliases/${alias.id}`],
      ["post", `/items/${item.id}/groups`, name],
      ["patch", `/groups/${group.id}`, name],
      ["delete", `/groups/${group.id}`],
      ["post", `/groups/${group.id}/modifiers`, name],
      ["patch", `/modifiers/${modifier.id}`, name],
      ["delete", `/modifiers/${modifier.id}`],
    ] as const;

    for (const [method, path, body] of attempts) {
      const res = await mutate(ownerB, method, path, body);
      expect(res.status, `${method} ${path}`).toBe(404);
    }
    expect(await getMenu(ownerA)).toEqual(menuA);
  });

  it("ignores a restaurantId in the body", async () => {
    const body = { name: "Mine", category: "x", basePrice: 1, restaurantId: restaurantA };
    expect((await mutate(ownerB, "post", "/items", body)).status).toBe(201);
    expect((await getMenu(ownerB)).items.map((item) => item.name)).toEqual(["Mine"]);
    expect(await getMenu(ownerA)).toEqual(menuA);
  });

  it("B can use the same names, and B's import never touches A's menu", async () => {
    expect((await mutate(ownerB, "post", "/import", dhakaMenu)).status).toBe(200);
    expect((await getMenu(ownerB)).items).toHaveLength(12);
    expect(await getMenu(ownerA)).toEqual(menuA);
  });
});
