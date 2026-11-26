import request from "supertest";
import { describe, expect, it } from "vitest";
import { createTestApp, TEST_WEB_ORIGIN } from "../helpers/app.js";

describe("app against the test database", () => {
  const app = createTestApp();

  it("GET /api/health runs SELECT 1 and reports the database up", async () => {
    const res = await request(app).get("/api/health");
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ ok: true, db: "up" });
  });

  it("returns the standard error shape for unknown routes", async () => {
    const res = await request(app).get("/api/does-not-exist");
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe("NOT_FOUND");
  });

  it("allows CORS with credentials for WEB_ORIGIN only", async () => {
    const allowed = await request(app).get("/api/health").set("Origin", TEST_WEB_ORIGIN);
    expect(allowed.headers["access-control-allow-origin"]).toBe(TEST_WEB_ORIGIN);
    expect(allowed.headers["access-control-allow-credentials"]).toBe("true");

    const other = await request(app).get("/api/health").set("Origin", "https://evil.example");
    expect(other.headers["access-control-allow-origin"]).toBeUndefined();
  });
});
