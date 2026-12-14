import request from "supertest";
import { describe, expect, it } from "vitest";
import { createRateLimiter, type AppLimiters } from "../../src/auth/rate-limit.js";
import { createTestApp, TEST_WEB_ORIGIN } from "../helpers/app.js";

describe("app against the test database", () => {
  const app = createTestApp();

  it("GET /health/deep runs SELECT 1 and reports the database up", async () => {
    const res = await request(app).get("/health/deep");
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ ok: true, db: "up" });
  });

  it("GET /health needs no login and is never rate limited", async () => {
    const app = createTestApp(undefined, { limiters: strictLimiters() });
    for (let i = 0; i < 5; i += 1) {
      const res = await request(app).get("/health");
      expect(res.status).toBe(200);
      expect(res.body).toEqual({ ok: true });
    }
  });

  it("returns the standard error shape for unknown routes", async () => {
    const res = await request(app).get("/api/does-not-exist");
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe("NOT_FOUND");
  });

  it("sends hardening headers on every response, errors included", async () => {
    for (const path of ["/api/health", "/api/does-not-exist"]) {
      const res = await request(app).get(path);
      expect(res.headers["x-content-type-options"]).toBe("nosniff");
      expect(res.headers["x-frame-options"]).toBe("DENY");
      expect(res.headers["content-security-policy"]).toBe("default-src 'none'; frame-ancestors 'none'");
      expect(res.headers["referrer-policy"]).toBe("no-referrer");
      expect(res.headers["x-powered-by"]).toBeUndefined();
    }
  });

  it("allows CORS with credentials for WEB_ORIGIN only", async () => {
    const allowed = await request(app).get("/api/health").set("Origin", TEST_WEB_ORIGIN);
    expect(allowed.headers["access-control-allow-origin"]).toBe(TEST_WEB_ORIGIN);
    expect(allowed.headers["access-control-allow-credentials"]).toBe("true");

    const other = await request(app).get("/api/health").set("Origin", "https://evil.example");
    expect(other.headers["access-control-allow-origin"]).toBeUndefined();
  });
});

// Every limiter refuses after one hit: any limit on /health would show up as a 429.
function strictLimiters(): AppLimiters {
  const one = () => createRateLimiter({ limit: 1, windowMs: 60_000 });
  return { loginFailuresPerEmail: one(), loginsPerIp: one(), registersPerIp: one(), simulationsPerRestaurant: one() };
}
