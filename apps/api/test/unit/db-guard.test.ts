import { describe, expect, it } from "vitest";
import { assertTestDatabase, type GuardInput } from "../setup/db-guard.js";

const HOST = "ap-southeast-1.aws.neon.tech";
const TEST_ENDPOINT = "ep-test-river-123456";
const NEON_TEST: GuardInput = {
  databaseUrl: `postgresql://u:p@${TEST_ENDPOINT}-pooler.${HOST}/readback`,
  directUrl: `postgresql://u:p@${TEST_ENDPOINT}.${HOST}/readback`,
  neonTestEndpoint: TEST_ENDPOINT,
  devDatabaseUrl: `postgresql://u:p@ep-dev-lake-654321-pooler.${HOST}/readback`,
  ciDatabaseFlag: undefined,
};

describe("assertTestDatabase", () => {
  it("allows the Neon test branch", () => {
    expect(() => assertTestDatabase(NEON_TEST)).not.toThrow();
  });

  it("refuses when NEON_TEST_ENDPOINT is missing", () => {
    expect(() => assertTestDatabase({ ...NEON_TEST, neonTestEndpoint: undefined })).toThrow(
      /NEON_TEST_ENDPOINT/,
    );
  });

  it("refuses a pooled URL from another branch", () => {
    const databaseUrl = `postgresql://u:p@ep-dev-lake-654321-pooler.${HOST}/readback`;
    expect(() => assertTestDatabase({ ...NEON_TEST, databaseUrl })).toThrow(/DATABASE_URL/);
  });

  it("refuses a direct URL from another branch", () => {
    const directUrl = `postgresql://u:p@ep-dev-lake-654321.${HOST}/readback`;
    expect(() => assertTestDatabase({ ...NEON_TEST, directUrl })).toThrow(/DIRECT_URL/);
  });

  it("refuses a non-pooled DATABASE_URL", () => {
    const databaseUrl = NEON_TEST.directUrl;
    expect(() => assertTestDatabase({ ...NEON_TEST, databaseUrl })).toThrow(/pooled/);
  });

  it("refuses when the test database equals the dev database", () => {
    const devDatabaseUrl = NEON_TEST.databaseUrl;
    expect(() => assertTestDatabase({ ...NEON_TEST, devDatabaseUrl })).toThrow(/same as the dev/);
  });

  it("refuses localhost without the CI flag", () => {
    const local = "postgresql://u:p@localhost:5432/readback_test";
    expect(() =>
      assertTestDatabase({ ...NEON_TEST, databaseUrl: local, directUrl: local }),
    ).toThrow();
  });

  it("allows localhost with READBACK_CI_DATABASE=1", () => {
    const local = "postgresql://u:p@localhost:5432/readback_test";
    const input = { ...NEON_TEST, databaseUrl: local, directUrl: local, ciDatabaseFlag: "1" };
    expect(() => assertTestDatabase(input)).not.toThrow();
  });

  it("refuses a remote database even with READBACK_CI_DATABASE=1", () => {
    expect(() => assertTestDatabase({ ...NEON_TEST, ciDatabaseFlag: "1" })).toThrow(/localhost/);
  });
});
