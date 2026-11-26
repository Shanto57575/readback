import { existsSync, readFileSync } from "node:fs";
import { parseEnv as parseDotenv } from "node:util";
import { assertTestDatabase } from "./db-guard.js";

// Loads .env.test (never .env) and checks it points at the test database.
// Values already in the environment (CI) win, because Node's loader never overrides them.
export function loadTestEnv(): void {
  if (existsSync(".env.test")) process.loadEnvFile(".env.test");

  const devEnv = existsSync(".env") ? parseDotenv(readFileSync(".env", "utf8")) : {};
  assertTestDatabase({
    databaseUrl: process.env.DATABASE_URL,
    directUrl: process.env.DIRECT_URL,
    neonTestEndpoint: process.env.NEON_TEST_ENDPOINT,
    devDatabaseUrl: devEnv.DATABASE_URL,
    ciDatabaseFlag: process.env.READBACK_CI_DATABASE,
  });
}
