import type { Response } from "express";
import { describe, expect, it } from "vitest";
import { createRateLimiter, refuseIfLimited } from "../../src/auth/rate-limit.js";
import { HttpError } from "../../src/errors.js";

function fakeClock(start = 0) {
  let time = start;
  return { now: () => time, advance: (ms: number) => (time += ms) };
}

describe("rate limiter", () => {
  it("allows up to the limit, then says how many seconds to wait", () => {
    const clock = fakeClock();
    const limiter = createRateLimiter({ limit: 2, windowMs: 60_000 }, clock.now);
    limiter.hit("a");
    expect(limiter.retryAfter("a")).toBe(0);
    limiter.hit("a");
    expect(limiter.retryAfter("a")).toBe(60);
    clock.advance(45_500);
    expect(limiter.retryAfter("a")).toBe(15);
  });

  it("counts each key on its own", () => {
    const limiter = createRateLimiter({ limit: 1, windowMs: 60_000 }, fakeClock().now);
    limiter.hit("a");
    expect(limiter.retryAfter("a")).toBeGreaterThan(0);
    expect(limiter.retryAfter("b")).toBe(0);
  });

  it("starts a fresh window once the old one ends", () => {
    const clock = fakeClock();
    const limiter = createRateLimiter({ limit: 1, windowMs: 1_000 }, clock.now);
    limiter.hit("a");
    clock.advance(1_000);
    expect(limiter.retryAfter("a")).toBe(0);
    limiter.hit("a");
    expect(limiter.retryAfter("a")).toBe(1);
  });
});

describe("refuseIfLimited", () => {
  function fakeResponse() {
    const headers: Record<string, string> = {};
    const res = { set: (name: string, value: string) => (headers[name] = value) } as unknown as Response;
    return { res, headers };
  }

  it("does nothing when every key is under its limit", () => {
    const { res, headers } = fakeResponse();
    refuseIfLimited(res, [[createRateLimiter({ limit: 1, windowMs: 1_000 }), "a"]]);
    expect(headers).toEqual({});
  });

  it("throws 429 with the longest Retry-After", () => {
    const clock = fakeClock();
    const short = createRateLimiter({ limit: 1, windowMs: 10_000 }, clock.now);
    const long = createRateLimiter({ limit: 1, windowMs: 90_000 }, clock.now);
    short.hit("a");
    long.hit("b");
    const { res, headers } = fakeResponse();
    expect(() => refuseIfLimited(res, [[short, "a"], [long, "b"]])).toThrow(HttpError);
    expect(headers["Retry-After"]).toBe("90");
  });
});
