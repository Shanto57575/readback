import express from "express";
import request from "supertest";
import { describe, expect, it, vi } from "vitest";
import { createHealthRouter } from "../../src/routes/health.route.js";

function appWithPing(ping: () => Promise<unknown>) {
  return express().use(createHealthRouter(ping));
}

describe("GET /health (liveness)", () => {
  it("answers 200 at the root and under /api without touching the database", async () => {
    const ping = vi.fn(async () => 1);
    for (const path of ["/health", "/api/health"]) {
      const res = await request(appWithPing(ping)).get(path);
      expect(res.status).toBe(200);
      expect(res.body).toEqual({ ok: true });
    }
    expect(ping).not.toHaveBeenCalled();
  });

  it("still answers 200 when the database is down", async () => {
    const res = await request(appWithPing(() => Promise.reject(new Error("down")))).get("/health");
    expect(res.status).toBe(200);
  });
});

describe("GET /health/deep (database stubbed)", () => {
  it("returns 200 when the ping succeeds", async () => {
    for (const path of ["/health/deep", "/api/health/deep"]) {
      const res = await request(appWithPing(async () => 1)).get(path);
      expect(res.status).toBe(200);
      expect(res.body).toEqual({ ok: true, db: "up" });
    }
  });

  it("returns 503 when the database is unreachable", async () => {
    const failingPing = () => Promise.reject(new Error("connection refused"));
    const res = await request(appWithPing(failingPing)).get("/health/deep");
    expect(res.status).toBe(503);
    expect(res.body).toEqual({ ok: false, db: "down" });
  });
});
