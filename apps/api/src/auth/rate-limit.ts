import type { Response } from "express";
import { HttpError } from "../errors.js";

// A fixed-window counter kept in memory. Enough for one API instance (Render's free plan runs
// one); a restart forgets the counts, which only makes the limit kinder.
export type LimitRule = { limit: number; windowMs: number };

export type RateLimiter = {
  // Seconds until `key` may try again, or 0 when it is under the limit. Counts nothing.
  retryAfter(key: string): number;
  // Counts one attempt for `key`.
  hit(key: string): void;
};

const SWEEP_AT = 10_000; // forget expired keys once the map gets this big

export function createRateLimiter({ limit, windowMs }: LimitRule, now: () => number = Date.now): RateLimiter {
  const windows = new Map<string, { count: number; resetAt: number }>();

  function current(key: string, time: number) {
    const window = windows.get(key);
    return window && window.resetAt > time ? window : undefined;
  }

  function sweep(time: number) {
    if (windows.size < SWEEP_AT) return;
    for (const [key, window] of windows) if (window.resetAt <= time) windows.delete(key);
  }

  return {
    retryAfter(key) {
      const time = now();
      const window = current(key, time);
      return window && window.count >= limit ? Math.ceil((window.resetAt - time) / 1000) : 0;
    },
    hit(key) {
      const time = now();
      const window = current(key, time);
      if (window) {
        window.count += 1;
        return;
      }
      sweep(time);
      windows.set(key, { count: 1, resetAt: time + windowMs });
    },
  };
}

// Throws 429 with Retry-After when any of the keys is over its limit.
export function refuseIfLimited(res: Response, checks: [RateLimiter, string][]): void {
  const wait = Math.max(0, ...checks.map(([limiter, key]) => limiter.retryAfter(key)));
  if (wait === 0) return;
  res.set("Retry-After", String(wait));
  throw new HttpError(429, "RATE_LIMITED", "Too many attempts. Try again later.");
}

export type AppLimiters = {
  loginFailuresPerEmail: RateLimiter; // stops guessing one account's password
  loginsPerIp: RateLimiter; // every login hashes a password: caps the CPU one client can use
  registersPerIp: RateLimiter; // stops scripted mass sign-ups
  simulationsPerRestaurant: RateLimiter; // each simulated call writes rows to the database
};

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;

// Loose enough that visitors sharing one IP (or the demo login) don't notice them.
export function defaultLimiters(): AppLimiters {
  return {
    loginFailuresPerEmail: createRateLimiter({ limit: 10, windowMs: 15 * MINUTE }),
    loginsPerIp: createRateLimiter({ limit: 50, windowMs: 15 * MINUTE }),
    registersPerIp: createRateLimiter({ limit: 10, windowMs: HOUR }),
    simulationsPerRestaurant: createRateLimiter({ limit: 200, windowMs: 24 * HOUR }),
  };
}
