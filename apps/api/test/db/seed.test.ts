import request from "supertest";
import { describe, expect, it } from "vitest";
import { seed, SEED_RESTAURANTS } from "../../prisma/seed.js";
import { createTestApp, TEST_WEB_ORIGIN } from "../helpers/app.js";
import { getTestPrisma } from "../helpers/db.js";

describe("seed", () => {
  it("creates both demo restaurants and their owners", async () => {
    const prisma = getTestPrisma();
    await seed(prisma, "seed-password-1");

    const restaurants = await prisma.restaurant.findMany({ include: { users: true } });
    expect(restaurants.map((r) => r.name).sort()).toEqual(SEED_RESTAURANTS.map((r) => r.name).sort());
    const dhaka = restaurants.find((r) => r.name === "Dhaka Burger House");
    expect(dhaka).toMatchObject({ currency: "BDT", timezone: "Asia/Dhaka" });
    expect(dhaka?.users.map((u) => u.email)).toEqual(["demo@readback.local"]);
    // A local seed (no public demo email) keeps the owners editable.
    expect(restaurants.flatMap((r) => r.users).every((u) => !u.readOnly)).toBe(true);
  });

  it("loads the demo menu into Dhaka Burger House only", async () => {
    const prisma = getTestPrisma();
    const dhaka = { restaurant: { name: "Dhaka Burger House" } };
    expect(await prisma.menuItem.count({ where: dhaka })).toBe(12);
    expect(await prisma.menuItem.count()).toBe(12);
    expect(await prisma.menuAlias.findFirst({ where: { normalized: "murgir burger" } })).not.toBeNull();
  });

  it("is safe to run again and updates the demo password", async () => {
    const prisma = getTestPrisma();
    await prisma.menuItem.updateMany({ where: { name: "Coke" }, data: { basePrice: 4500 } });
    await seed(prisma, "seed-password-2");
    expect(await prisma.restaurant.count()).toBe(2);
    expect(await prisma.user.count()).toBe(2);
    // The menu is not reloaded, so edits survive.
    expect(await prisma.menuItem.count()).toBe(12);
    expect(await prisma.menuItem.findFirst({ where: { name: "Coke" } })).toMatchObject({
      basePrice: 4500,
    });

    const login = await request(createTestApp())
      .post("/api/auth/login")
      .set("Origin", TEST_WEB_ORIGIN)
      .send({ email: "demo@readback.local", password: "seed-password-2" });
    expect(login.status).toBe(200);
    expect(login.body.restaurant.name).toBe("Dhaka Burger House");
  });

  it("uses a custom demo email when one is given", async () => {
    const prisma = getTestPrisma();
    await seed(prisma, "seed-password-3", "demo@getreadback.test");
    const demo = await prisma.user.findUniqueOrThrow({ where: { email: "demo@getreadback.test" }, include: { restaurant: true } });
    expect(demo.restaurant.name).toBe("Dhaka Burger House");
    expect(await prisma.menuItem.count({ where: { restaurantId: demo.restaurantId } })).toBe(12);
    // Its password is public, so every login this seed wrote becomes read-only.
    const seeded = await prisma.user.findMany({ where: { email: { in: ["demo@getreadback.test", "demo2@readback.local"] } } });
    expect(seeded.map((u) => u.readOnly)).toEqual([true, true]);
  });
});
