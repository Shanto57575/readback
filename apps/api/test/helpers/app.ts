import { createApp } from "../../src/app.js";
import { createLogger } from "../../src/logger.js";
import { getTestPrisma } from "./db.js";

export const TEST_WEB_ORIGIN = "http://localhost:5173";

// The real app wired to the test database, with logging silenced.
export function createTestApp() {
  return createApp({
    prisma: getTestPrisma(),
    logger: createLogger("test"),
    webOrigin: TEST_WEB_ORIGIN,
  });
}
