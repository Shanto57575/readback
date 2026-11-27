import request from "supertest";
import { beforeAll, describe, expect, it } from "vitest";
import { createTestApp, registerOwner, type Agent } from "../helpers/app.js";
import { createItem, getMenu, mutate } from "../helpers/menu.js";

const app = createTestApp();
let owner: Agent;

beforeAll(async () => {
  owner = (await registerOwner(app, "items@example.com")).agent;
});

describe("menu access", () => {
  it("needs a login", async () => {
    const res = await request(app).get("/api/menu");
    expect(res.status).toBe(401);
  });

  it("refuses a write from another origin", async () => {
    const res = await owner.post("/api/menu/items").set("Origin", "https://evil.example").send({});
    expect(res.status).toBe(403);
  });
});

describe("menu items", () => {
  it("starts empty, then lists items in the order they were created", async () => {
    expect(await getMenu(owner)).toEqual({ items: [] });
    await createItem(owner, "Zinger");
    await createItem(owner, "Apple Pie");
    const names = (await getMenu(owner)).items.map((item) => item.name);
    expect(names).toEqual(["Zinger", "Apple Pie"]);
  });

  it("returns only public fields", async () => {
    const item = await createItem(owner, "Tea");
    expect(item).toEqual({
      id: expect.any(String),
      name: "Tea",
      category: "Test",
      basePrice: 1000,
      available: true,
      aliases: [],
      modifierGroups: [],
    });
  });

  it("updates only the fields that were sent", async () => {
    const item = await createItem(owner, "Soup");
    const res = await mutate(owner, "patch", `/items/${item.id}`, { basePrice: 1500 });
    expect(res.status).toBe(200);
    expect(res.body.item).toMatchObject({ name: "Soup", basePrice: 1500, available: true });
  });

  it("lets an item keep its own name when updated", async () => {
    const item = await createItem(owner, "Rice");
    const res = await mutate(owner, "patch", `/items/${item.id}`, { name: "RICE" });
    expect(res.status).toBe(200);
    expect(res.body.item.name).toBe("RICE");
  });

  it("toggles availability", async () => {
    const item = await createItem(owner, "Salad");
    const res = await mutate(owner, "patch", `/items/${item.id}/availability`, {
      available: false,
    });
    expect(res.body.item.available).toBe(false);
  });

  it("rejects a float price and a missing availability", async () => {
    const body = { name: "Float", category: "Test", basePrice: 10.5 };
    const res = await mutate(owner, "post", "/items", body);
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("VALIDATION_ERROR");
    const item = await createItem(owner, "Naan");
    expect((await mutate(owner, "patch", `/items/${item.id}/availability`, {})).status).toBe(400);
  });

  it("returns 409 for a name that matches another item, and 400 for symbols only", async () => {
    await createItem(owner, "Coke");
    const other = await createItem(owner, "Sprite");
    const body = { category: "Test", basePrice: 1 };
    const created = await mutate(owner, "post", "/items", { ...body, name: "coke!" });
    expect(created.status).toBe(409);
    expect(created.body.error.code).toBe("DUPLICATE_ITEM");
    expect((await mutate(owner, "patch", `/items/${other.id}`, { name: "Coke" })).status).toBe(409);
    expect((await mutate(owner, "post", "/items", { ...body, name: "?!" })).status).toBe(400);
  });

  it("deletes an item, then answers 404 for it", async () => {
    const item = await createItem(owner, "Gone");
    expect((await mutate(owner, "delete", `/items/${item.id}`)).status).toBe(204);
    expect((await mutate(owner, "delete", `/items/${item.id}`)).status).toBe(404);
    expect((await mutate(owner, "patch", `/items/${item.id}`, { name: "X" })).status).toBe(404);
  });
});

describe("aliases", () => {
  it("adds, rejects duplicates after normalization, and deletes", async () => {
    const burger = await createItem(owner, "Burger");
    const path = `/items/${burger.id}/aliases`;

    const added = await mutate(owner, "post", path, { alias: "Murgir-Burger" });
    expect(added.status).toBe(201);
    expect(added.body.alias).toEqual({ id: expect.any(String), alias: "Murgir-Burger" });

    const duplicate = await mutate(owner, "post", path, { alias: "murgir burger" });
    expect(duplicate.status).toBe(409);
    expect(duplicate.body.error.code).toBe("DUPLICATE_ALIAS");
    expect((await mutate(owner, "post", path, { alias: "!!" })).status).toBe(400);

    const aliasPath = `/aliases/${added.body.alias.id}`;
    expect((await mutate(owner, "delete", aliasPath)).status).toBe(204);
    expect((await mutate(owner, "delete", aliasPath)).status).toBe(404);
  });
});
