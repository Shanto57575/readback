import request from "supertest";
import { describe, expect, it } from "vitest";
import { createRateLimiter, type AppLimiters } from "../../src/auth/rate-limit.js";
import { createEventProcessor } from "../../src/processing/event-processor.js";
import { createTestApp, looseLimiters, registerOwner, TEST_PASSWORD, TEST_WEB_ORIGIN, testLogger } from "../helpers/app.js";
import { getTestPrisma } from "../helpers/db.js";

const tight = (limit: number) => createRateLimiter({ limit, windowMs: 60_000 });
const appWith = (limits: Partial<AppLimiters>, demo = false) =>
  createTestApp(demo ? createEventProcessor(getTestPrisma(), testLogger) : undefined, {
    demo,
    limiters: { ...looseLimiters(), ...limits },
  });

const login = (app: ReturnType<typeof createTestApp>, email: string, password: string) =>
  request(app).post("/api/auth/login").set("Origin", TEST_WEB_ORIGIN).send({ email, password });

describe("login rate limits", () => {
  it("locks an email after too many wrong passwords, even the right one", async () => {
    const app = appWith({ loginFailuresPerEmail: tight(2) });
    await registerOwner(app, "guess-me@example.com");
    expect((await login(app, "guess-me@example.com", "wrong-1")).status).toBe(401);
    expect((await login(app, "guess-me@example.com", "wrong-2")).status).toBe(401);

    const locked = await login(app, "Guess-Me@example.com", TEST_PASSWORD);
    expect(locked.status).toBe(429);
    expect(locked.body.error.code).toBe("RATE_LIMITED");
    expect(Number(locked.headers["retry-after"])).toBeGreaterThan(0);
  });

  it("does not count successful logins against the email", async () => {
    const app = appWith({ loginFailuresPerEmail: tight(1) });
    await registerOwner(app, "regular@example.com");
    for (let i = 0; i < 3; i += 1) {
      expect((await login(app, "regular@example.com", TEST_PASSWORD)).status).toBe(200);
    }
  });

  it("caps logins per IP, right or wrong", async () => {
    const app = appWith({ loginsPerIp: tight(2) });
    await registerOwner(app, "busy@example.com");
    await login(app, "busy@example.com", TEST_PASSWORD);
    await login(app, "someone@example.com", "wrong-password");
    expect((await login(app, "busy@example.com", TEST_PASSWORD)).status).toBe(429);
  });
});

describe("register rate limit", () => {
  it("caps sign-ups per IP", async () => {
    const app = appWith({ registersPerIp: tight(1) });
    await registerOwner(app, "first@example.com");
    const res = await request(app)
      .post("/api/auth/register")
      .set("Origin", TEST_WEB_ORIGIN)
      .send({ restaurantName: "Second", email: "second@example.com", password: TEST_PASSWORD });
    expect(res.status).toBe(429);
    expect(await getTestPrisma().user.count({ where: { email: "second@example.com" } })).toBe(0);
  });
});

describe("simulate rate limit", () => {
  it("caps simulated calls per restaurant", async () => {
    const app = appWith({ simulationsPerRestaurant: tight(1) }, true);
    const { agent } = await registerOwner(app, "simulator@example.com");
    const simulate = () => agent.post("/api/demo/simulate").set("Origin", TEST_WEB_ORIGIN).send({ scenario: "clean-english" });
    expect((await simulate()).status).toBe(201);
    expect((await simulate()).status).toBe(429);
  });
});
