import { describe, expect, it } from "vitest";
import { newSessionId, SESSION_TTL_MS, sessionCookieOptions } from "../../src/auth/session.js";

describe("session ids", () => {
  it("are 32 random bytes as 64 hex characters", () => {
    expect(newSessionId()).toMatch(/^[0-9a-f]{64}$/);
  });

  it("are different every time", () => {
    expect(newSessionId()).not.toBe(newSessionId());
  });

  it("last 7 days", () => {
    expect(SESSION_TTL_MS).toBe(7 * 24 * 60 * 60 * 1000);
  });
});

describe("session cookie options", () => {
  it("are httpOnly, SameSite=Lax and signed", () => {
    const options = sessionCookieOptions(false);
    expect(options).toMatchObject({ httpOnly: true, sameSite: "lax", signed: true, path: "/" });
  });

  it("are Secure only in production", () => {
    expect(sessionCookieOptions(true).secure).toBe(true);
    expect(sessionCookieOptions(false).secure).toBe(false);
  });
});
