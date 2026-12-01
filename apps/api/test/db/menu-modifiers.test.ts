import type { MenuItemResponse } from "@readback/shared";
import { beforeAll, describe, expect, it } from "vitest";
import { createTestApp, registerOwner, type Agent } from "../helpers/app.js";
import { createGroup, createItem, getMenu, mutate } from "../helpers/menu.js";

const app = createTestApp();
let owner: Agent;
let item: MenuItemResponse;

beforeAll(async () => {
  owner = (await registerOwner(app, "modifiers@example.com")).agent;
  item = await createItem(owner, "Coke");
});

describe("modifier groups", () => {
  it("creates a group with defaults and updates it", async () => {
    const group = await createGroup(owner, item.id);
    expect(group).toMatchObject({ required: false, minSelect: 0, maxSelect: 1, modifiers: [] });

    const body = { required: true, minSelect: 1 };
    const res = await mutate(owner, "patch", `/groups/${group.id}`, body);
    expect(res.status).toBe(200);
    expect(res.body.group).toMatchObject({ name: "Size", required: true, minSelect: 1 });
  });

  it("checks a one-sided range change against the stored values", async () => {
    const group = await createGroup(owner, item.id);
    const res = await mutate(owner, "patch", `/groups/${group.id}`, { minSelect: 2 });
    expect(res.status).toBe(400);
    expect(res.body.error.message).toContain("maxSelect");

    const both = { minSelect: 2, maxSelect: 3 };
    expect((await mutate(owner, "patch", `/groups/${group.id}`, both)).status).toBe(200);
  });

  it("deletes a group", async () => {
    const group = await createGroup(owner, item.id);
    expect((await mutate(owner, "delete", `/groups/${group.id}`)).status).toBe(204);
    expect((await mutate(owner, "delete", `/groups/${group.id}`)).status).toBe(404);
  });

  it("answers 404 for a missing item or group", async () => {
    const name = { name: "x" };
    expect((await mutate(owner, "post", "/items/missing/groups", name)).status).toBe(404);
    expect((await mutate(owner, "patch", "/groups/missing", name)).status).toBe(404);
    expect((await mutate(owner, "post", "/groups/missing/modifiers", name)).status).toBe(404);
  });
});

describe("modifiers", () => {
  it("creates in order, updates and deletes", async () => {
    const tea = await createItem(owner, "Tea");
    const group = await createGroup(owner, tea.id);
    const path = `/groups/${group.id}/modifiers`;
    await mutate(owner, "post", path, { name: "Regular" });
    const large = await mutate(owner, "post", path, { name: "Large", priceDelta: 2000 });
    expect(large.status).toBe(201);
    expect(large.body.modifier).toEqual({
      id: expect.any(String),
      name: "Large",
      priceDelta: 2000,
      available: true,
      aliases: [],
    });

    const modifierPath = `/modifiers/${large.body.modifier.id}`;
    const updated = await mutate(owner, "patch", modifierPath, { available: false });
    expect(updated.body.modifier).toMatchObject({ priceDelta: 2000, available: false });

    const stored = (await getMenu(owner)).items.find((i) => i.id === tea.id);
    expect(stored?.modifierGroups[0]?.modifiers.map((m) => m.name)).toEqual(["Regular", "Large"]);

    expect((await mutate(owner, "delete", modifierPath)).status).toBe(204);
    expect((await mutate(owner, "delete", modifierPath)).status).toBe(404);
  });

  it("stores aliases on create, replaces the list on update, and limits them", async () => {
    const group = await createGroup(owner, item.id);
    const path = `/groups/${group.id}/modifiers`;
    const created = await mutate(owner, "post", path, { name: "Large", aliases: [" boro ", "বড়"] });
    expect(created.status).toBe(201);
    expect(created.body.modifier.aliases).toEqual(["boro", "বড়"]);
    expect((await mutate(owner, "post", path, { name: "Regular" })).body.modifier.aliases).toEqual([]);

    const modifierPath = `/modifiers/${created.body.modifier.id}`;
    const updated = await mutate(owner, "patch", modifierPath, { aliases: ["লার্জ"] });
    expect(updated.body.modifier).toMatchObject({ name: "Large", aliases: ["লার্জ"] });

    const tooMany = Array.from({ length: 11 }, (_, i) => `alias ${i}`);
    expect((await mutate(owner, "patch", modifierPath, { aliases: tooMany })).status).toBe(400);
    expect((await mutate(owner, "patch", modifierPath, { aliases: [""] })).status).toBe(400);
  });

  it("rejects a float price delta", async () => {
    const group = await createGroup(owner, item.id);
    const body = { name: "Half", priceDelta: 0.5 };
    expect((await mutate(owner, "post", `/groups/${group.id}/modifiers`, body)).status).toBe(400);
  });
});
