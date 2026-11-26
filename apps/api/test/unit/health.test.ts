import express from "express";
import request from "supertest";
import { describe, expect, it } from "vitest";
import { createHealthRouter } from "../../src/routes/health.route.js";

function appWithPing(ping: () => Promise<unknown>) {
  return express().use(createHealthRouter(ping));
}

describe("GET /api/health (database stubbed)", () => {
  it("returns 200 when the ping succeeds", async () => {
    const res = await request(appWithPing(async () => 1)).get("/api/health");
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ ok: true, db: "up" });
  });

  it("returns 503 when the database is unreachable", async () => {
    const failingPing = () => Promise.reject(new Error("connection refused"));
    const res = await request(appWithPing(failingPing)).get("/api/health");
    expect(res.status).toBe(503);
    expect(res.body).toEqual({ ok: false, db: "down" });
  });
});
