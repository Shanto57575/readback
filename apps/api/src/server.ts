import { existsSync } from "node:fs";
import { createApp } from "./app.js";
import { createPrismaClient } from "./db.js";
import { parseEncKey } from "./crypto/secret-box.js";
import { parseEnv, publicApiUrlOf } from "./env.js";
import { createLogger } from "./logger.js";
import { httpSender } from "./demo/demo.route.js";
import { createEventProcessor, startRetryLoop } from "./processing/event-processor.js";
import { reconcileCalls, startReconcileLoop } from "./processing/reconcile.js";
import { vapiRecordingLink } from "./vapi/recording.js";
import { vapiListCalls } from "./vapi/vapi-api.js";

// Values already set in the shell win over .env (Node's loader never overrides them).
if (existsSync(".env")) process.loadEnvFile(".env");

const env = parseEnv(process.env);
const logger = createLogger(env.NODE_ENV);
const prisma = createPrismaClient(env.DATABASE_URL);
const processor = createEventProcessor(prisma, logger);
const app = createApp({
  prisma,
  logger,
  webOrigin: env.WEB_ORIGIN,
  sessionSecret: env.SESSION_SECRET,
  isProduction: env.NODE_ENV === "production",
  secretEncKey: parseEncKey(env.SECRET_ENC_KEY),
  publicApiUrl: publicApiUrlOf(env),
  processor,
  // Demo traffic goes to this server itself, through the real Vapi routes.
  demo: { enabled: env.DEMO_MODE, send: httpSender(`http://localhost:${env.PORT}`) },
  voiceBudgetMicros: Math.round(env.VOICE_DAILY_BUDGET_USD * 1_000_000),
  recordingLink: env.VAPI_PRIVATE_KEY ? vapiRecordingLink(env.VAPI_PRIVATE_KEY) : undefined,
  // Never in production: payloads hold transcripts with customers' personal data.
  vapiCaptureDir: env.NODE_ENV === "production" ? undefined : env.VAPI_CAPTURE_DIR,
});
if (env.DEMO_MODE) logger.warn("DEMO_MODE is on: the dashboard can simulate calls");

const server = app.listen(env.PORT, () => {
  logger.info(`API listening on http://localhost:${env.PORT}`);
});
// Unprocessed webhook events are retried on startup and every 5 minutes.
const stopRetryLoop = startRetryLoop(processor, logger);
// Calls whose end-of-call report never arrived (e.g. Vapi sent it while this server slept) are
// fetched from Vapi on startup and every 15 min.
const stopReconcileLoop = env.VAPI_PRIVATE_KEY
  ? startReconcileLoop(() => reconcileCalls({ prisma, processor, logger, listCalls: vapiListCalls(env.VAPI_PRIVATE_KEY!), now: new Date() }), logger)
  : () => {};
if (!env.VAPI_PRIVATE_KEY) logger.warn("VAPI_PRIVATE_KEY is not set: calls missed while the API was down are not reconciled");

async function shutdown(signal: string): Promise<void> {
  logger.info(`${signal} received, shutting down`);
  server.close();
  stopRetryLoop();
  stopReconcileLoop();
  await processor.whenIdle();
  await prisma.$disconnect();
  process.exit(0);
}

process.on("SIGINT", () => void shutdown("SIGINT"));
process.on("SIGTERM", () => void shutdown("SIGTERM"));
