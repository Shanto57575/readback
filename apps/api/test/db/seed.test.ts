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
  });

  it("is safe to run again and updates the demo password", async () => {
    const prisma = getTestPrisma();
    await seed(prisma, "seed-password-2");
    expect(await prisma.restaurant.count()).toBe(2);
    expect(await prisma.user.count()).toBe(2);

    const login = await request(createTestApp())
      .post("/api/auth/login")
      .set("Origin", TEST_WEB_ORIGIN)
      .send({ email: "demo@readback.local", password: "seed-password-2" });
    expect(login.status).toBe(200);
    expect(login.body.restaurant.name).toBe("Dhaka Burger House");
  });
});
