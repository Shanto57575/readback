import { describe, expect, it } from "vitest";
import { parseEnv, publicApiUrlOf } from "../../src/env.js";

const VALID = {
  DATABASE_URL: "postgresql://user:pass@ep-dev-1-pooler.ap-southeast-1.aws.neon.tech/readback",
  WEB_ORIGIN: "http://localhost:5173",
  SESSION_SECRET: "x".repeat(32),
  SECRET_ENC_KEY: "ab".repeat(32),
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
    expect(() => parseEnv({})).toThrow(
      /DATABASE_URL[\s\S]*WEB_ORIGIN[\s\S]*SESSION_SECRET[\s\S]*SECRET_ENC_KEY/,
    );
  });

  it("rejects a DATABASE_URL that is not a postgres URL", () => {
    expect(() => parseEnv({ ...VALID, DATABASE_URL: "mysql://localhost/db" })).toThrow(
      /DATABASE_URL/,
    );
  });

  it("rejects a short SESSION_SECRET", () => {
    expect(() => parseEnv({ ...VALID, SESSION_SECRET: "short" })).toThrow(/at least 32/);
  });

  it("rejects a SECRET_ENC_KEY that is not 32 bytes of hex", () => {
    expect(() => parseEnv({ ...VALID, SECRET_ENC_KEY: "z".repeat(64) })).toThrow(/64 hex/);
  });

  it("reads DEMO_MODE as a boolean that is off unless exactly \"true\"", () => {
    expect(parseEnv(VALID).DEMO_MODE).toBe(false);
    expect(parseEnv({ ...VALID, DEMO_MODE: "true" }).DEMO_MODE).toBe(true);
    expect(parseEnv({ ...VALID, DEMO_MODE: "" }).DEMO_MODE).toBe(false);
    expect(() => parseEnv({ ...VALID, DEMO_MODE: "yes" })).toThrow(/DEMO_MODE/);
  });

  it("treats an empty PUBLIC_API_URL as not set", () => {
    expect(parseEnv({ ...VALID, PUBLIC_API_URL: "" }).PUBLIC_API_URL).toBeUndefined();
  });
});

describe("publicApiUrlOf", () => {
  it("defaults to localhost on the API port", () => {
    expect(publicApiUrlOf({ PORT: 4000, PUBLIC_API_URL: undefined })).toBe("http://localhost:4000");
  });

  it("drops a trailing slash", () => {
    expect(publicApiUrlOf({ PORT: 1, PUBLIC_API_URL: "https://x.trycloudflare.com/" })).toBe(
      "https://x.trycloudflare.com",
    );
  });
});
