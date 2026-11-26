import { afterAll, beforeAll } from "vitest";
import { getTestPrisma, resetDatabase } from "../helpers/db.js";
import { loadTestEnv } from "./test-env.js";

// Runs before each database test file: re-check the target, then start from empty tables.
loadTestEnv();

beforeAll(async () => {
  await resetDatabase(getTestPrisma());
});

afterAll(async () => {
  await getTestPrisma().$disconnect();
});
