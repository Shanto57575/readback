import { describe, expect, it } from "vitest";
import { loginSchema, registerSchema } from "../src/auth.schema.js";

const VALID = { restaurantName: "Dhaka Burger House", email: "Owner@Example.com ", password: "longenough" };

describe("registerSchema", () => {
  it("trims and lowercases the email and applies defaults", () => {
    const parsed = registerSchema.parse(VALID);
    expect(parsed.email).toBe("owner@example.com");
    expect(parsed.currency).toBe("BDT");
    expect(parsed.timezone).toBe("Asia/Dhaka");
  });

  it("rejects a short password", () => {
    expect(registerSchema.safeParse({ ...VALID, password: "short" }).success).toBe(false);
  });

  it("rejects an invalid email", () => {
    expect(registerSchema.safeParse({ ...VALID, email: "not-an-email" }).success).toBe(false);
  });

  it("rejects a lowercase or non-3-letter currency", () => {
    expect(registerSchema.safeParse({ ...VALID, currency: "bdt" }).success).toBe(false);
    expect(registerSchema.safeParse({ ...VALID, currency: "TAKA" }).success).toBe(false);
  });

  it("accepts a real time zone and rejects a made-up one", () => {
    expect(registerSchema.safeParse({ ...VALID, timezone: "America/New_York" }).success).toBe(true);
    expect(registerSchema.safeParse({ ...VALID, timezone: "Mars/Olympus" }).success).toBe(false);
  });

  it("rejects an empty restaurant name", () => {
    expect(registerSchema.safeParse({ ...VALID, restaurantName: "   " }).success).toBe(false);
  });
});

describe("loginSchema", () => {
  it("normalises the email the same way as register", () => {
    expect(loginSchema.parse({ email: " A@B.CO", password: "x" }).email).toBe("a@b.co");
  });

  it("requires a password", () => {
    expect(loginSchema.safeParse({ email: "a@b.co", password: "" }).success).toBe(false);
  });
});
