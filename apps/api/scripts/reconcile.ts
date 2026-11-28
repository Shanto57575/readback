import { existsSync } from "node:fs";
import { createPrismaClient } from "../src/db.js";
import { createLogger } from "../src/logger.js";
import { createEventProcessor } from "../src/processing/event-processor.js";
import { reconcileCalls } from "../src/processing/reconcile.js";
import { vapiListCalls } from "../src/vapi/vapi-api.js";

// pnpm reconcile: one reconciliation run now (the API also runs it every 15 minutes).
// Recovers ended Vapi calls of the last 3 days whose end-of-call report never reached us.

async function main(): Promise<void> {
  if (existsSync(".env")) process.loadEnvFile(".env");
  const { DATABASE_URL, VAPI_PRIVATE_KEY } = process.env;
  if (!DATABASE_URL || !VAPI_PRIVATE_KEY) throw new Error("DATABASE_URL and VAPI_PRIVATE_KEY must be set in apps/api/.env");

  const logger = createLogger("development");
  const prisma = createPrismaClient(DATABASE_URL);
  const processor = createEventProcessor(prisma, logger);
  try {
    const recovered = await reconcileCalls({ prisma, processor, logger, listCalls: vapiListCalls(VAPI_PRIVATE_KEY), now: new Date() });
    await processor.whenIdle();
    console.log(`Recovered ${recovered} call(s).`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err: unknown) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
