import request from "supertest";
import { beforeAll, describe, expect, it } from "vitest";
import { createTestApp, registerOwner, TEST_WEB_ORIGIN, type Agent } from "../helpers/app.js";

const app = createTestApp();

describe("tenant isolation", () => {
  let ownerA: Agent;
  let restaurantA: string;
  let restaurantB: string;

  beforeAll(async () => {
    const a = await registerOwner(app, "a@example.com");
    const b = await registerOwner(app, "b@example.com");
    ownerA = a.agent;
    restaurantA = a.me.restaurant.id;
    restaurantB = b.me.restaurant.id;
  });

  it("a user can read their own restaurant", async () => {
    const res = await ownerA.get(`/api/restaurants/${restaurantA}`);
    expect(res.status).toBe(200);
    expect(res.body.restaurant.id).toBe(restaurantA);
  });

  it("user A gets 404 for restaurant B's data", async () => {
    const res = await ownerA.get(`/api/restaurants/${restaurantB}`);
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe("NOT_FOUND");
  });

  it("a restaurantId in the request body is ignored", async () => {
    // /api/me always answers from the session, whatever the client claims.
    const res = await ownerA.get("/api/me").send({ restaurantId: restaurantB });
    expect(res.body.restaurant.id).toBe(restaurantA);
  });

  it("anonymous requests get 401, not data", async () => {
    const res = await request(app).get(`/api/restaurants/${restaurantA}`);
    expect(res.status).toBe(401);
  });
});

describe("Origin check (CSRF)", () => {
  const body = { email: "csrf@example.com", password: "irrelevant-password" };

  it("rejects a POST without an Origin header", async () => {
    const res = await request(app).post("/api/auth/login").send(body);
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe("FORBIDDEN_ORIGIN");
  });

  it("rejects a POST from another site", async () => {
    const res = await request(app)
      .post("/api/auth/login")
      .set("Origin", "https://evil.example")
      .send(body);
    expect(res.status).toBe(403);
  });

  it("cannot be skipped by writing the path in upper case", async () => {
    const res = await request(app).post("/API/auth/logout").set("Origin", "https://evil.example");
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe("FORBIDDEN_ORIGIN");
  });

  it("allows a POST from WEB_ORIGIN", async () => {
    const res = await request(app).post("/api/auth/login").set("Origin", TEST_WEB_ORIGIN).send(body);
    expect(res.status).toBe(401); // reaches the handler: unknown user
  });

  it("does not apply to GET requests", async () => {
    const res = await request(app).get("/api/health");
    expect(res.status).toBe(200);
  });
});
