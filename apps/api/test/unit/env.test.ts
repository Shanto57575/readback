import { describe, expect, it } from "vitest";
import { parseEnv } from "../../src/env.js";

const VALID = {
  DATABASE_URL: "postgresql://user:pass@ep-dev-1-pooler.ap-southeast-1.aws.neon.tech/readback",
  WEB_ORIGIN: "http://localhost:5173",
  SESSION_SECRET: "x".repeat(32),
};

describe("parseEnv", () => {
  it("accepts a valid environment and applies defaults", () => {
    const env = parseEnv(VALID);
    expect(env.PORT).toBe(4000);
    expect(env.NODE_ENV).toBe("development");
  });

  it("coerces PORT from a string", () => {
    expect(parseEnv({ ...VALID, PORT: "8080" }).PORT).toBe(8080);
  });

  it("fails with a message naming each missing variable", () => {
    expect(() => parseEnv({})).toThrow(/DATABASE_URL[\s\S]*WEB_ORIGIN[\s\S]*SESSION_SECRET/);
  });

  it("rejects a DATABASE_URL that is not a postgres URL", () => {
    expect(() => parseEnv({ ...VALID, DATABASE_URL: "mysql://localhost/db" })).toThrow(
      /DATABASE_URL/,
    );
  });

  it("rejects a short SESSION_SECRET", () => {
    expect(() => parseEnv({ ...VALID, SESSION_SECRET: "short" })).toThrow(/at least 32/);
  });
});
