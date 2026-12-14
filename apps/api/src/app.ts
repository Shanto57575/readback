import cookieParser from "cookie-parser";
import cors from "cors";
import express, { type Express } from "express";
import type { Logger } from "pino";
import { pinoHttp } from "pino-http";
import { originCheck } from "./auth/origin-check.js";
import { defaultLimiters, type AppLimiters } from "./auth/rate-limit.js";
import { blockReadOnlyWrites, requireAuth } from "./auth/require-auth.js";
import type { PrismaClient } from "./db.js";
import { errorHandler, notFoundHandler } from "./errors.js";
import { createDemoRouter, type DemoSender } from "./demo/demo.route.js";
import type { EventProcessor } from "./processing/event-processor.js";
import { createAuthRouter } from "./routes/auth.route.js";
import { createCallsRouter } from "./routes/calls.route.js";
import { createConnectionRouter } from "./routes/connection.route.js";
import { createFindingsRouter } from "./routes/findings.route.js";
import { createHealthRouter, LIVENESS_PATHS } from "./routes/health.route.js";
import { createMeRouter } from "./routes/me.route.js";
import { createMenuItemsRouter } from "./routes/menu-items.route.js";
import { createMenuModifiersRouter } from "./routes/menu-modifiers.route.js";
import { createRestaurantRouter } from "./routes/restaurant.route.js";
import { createStatsRouter } from "./routes/stats.route.js";
import { createTicketsRouter } from "./routes/tickets.route.js";
import { createVoiceRouter } from "./routes/voice.route.js";
import { createToolsRouter } from "./vapi/tools.route.js";
import type { RecordingLink } from "./vapi/recording.js";
import { createWebhookRouter } from "./vapi/webhook.route.js";
import { securityHeaders } from "./security-headers.js";

export type AppDeps = {
  prisma: PrismaClient;
  logger: Logger;
  webOrigin: string;
  sessionSecret: string;
  isProduction: boolean;
  secretEncKey: Buffer; // from SECRET_ENC_KEY
  publicApiUrl: string; // base of the webhook and tool URLs handed to Vapi
  processor: EventProcessor; // processes stored webhook events after the response
  demo?: { enabled: boolean; send: DemoSender }; // DEMO_MODE; off when missing
  voiceBudgetMicros?: number; // VOICE_DAILY_BUDGET_USD in USD millionths; 1 USD when missing
  vapiCaptureDir?: string; // VAPI_CAPTURE_DIR (dev only): save real Vapi request bodies there
  recordingLink?: RecordingLink; // from VAPI_PRIVATE_KEY; recordings are unavailable without it
  limiters?: AppLimiters; // rate limits; tests pass small ones
};

export function createApp(deps: AppDeps): Express {
  const { prisma, logger, webOrigin, sessionSecret, isProduction, secretEncKey, publicApiUrl, processor } =
    deps;
  const app = express();
  app.disable("x-powered-by");
  app.use(securityHeaders);
  // Behind Render's proxy in production, so `secure` cookies and req.protocol work.
  if (isProduction) app.set("trust proxy", 1);

  // A keep-awake pinger hits the liveness check every few minutes: no log line for those.
  app.use(pinoHttp({ logger, autoLogging: { ignore: (req) => LIVENESS_PATHS.includes(req.url?.split("?")[0] ?? "") } }));
  // An array makes `cors` send the allow-origin header only when the request's Origin matches.
  app.use(cors({ origin: [webOrigin], credentials: true }));
  app.use(cookieParser(sessionSecret));
  app.use(jsonExceptRawRoutes());
  app.use(originCheck(webOrigin));

  app.use(createHealthRouter(() => prisma.$queryRaw`SELECT 1`));
  app.use(createWebhookRouter({ prisma, logger, secretEncKey, processor, captureDir: deps.vapiCaptureDir }));
  app.use(createToolsRouter({ prisma, logger, secretEncKey, captureDir: deps.vapiCaptureDir }));
  const limiters = deps.limiters ?? defaultLimiters();
  const demo = deps.demo ?? { enabled: false, send: async () => 404 };
  app.use(createDemoRouter({ prisma, secretEncKey, processor, ...demo, limiter: limiters.simulationsPerRestaurant }));
  app.use(createAuthRouter({ prisma, isProduction, limiters }));
  app.use(createMeRouter(prisma));
  app.use(createRestaurantRouter(prisma));
  app.use("/api/calls", requireAuth(prisma), createCallsRouter(prisma, deps.recordingLink));
  app.use("/api/findings", requireAuth(prisma), createFindingsRouter(prisma));
  app.use("/api/tickets", requireAuth(prisma), createTicketsRouter(prisma));
  app.use("/api/stats", requireAuth(prisma), createStatsRouter(prisma));
  app.use("/api/voice", requireAuth(prisma), createVoiceRouter({ prisma, budgetMicros: deps.voiceBudgetMicros ?? 1_000_000 }));
  app.use(
    "/api/connections",
    requireAuth(prisma),
    blockReadOnlyWrites,
    createConnectionRouter({ prisma, secretEncKey, publicApiUrl }),
  );
  // Every menu route needs a login; the read-only demo login may only read the menu.
  app.use(
    "/api/menu",
    requireAuth(prisma),
    blockReadOnlyWrites,
    createMenuItemsRouter(prisma),
    createMenuModifiersRouter(prisma),
  );

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}

// Vapi routes need the raw body to verify signatures, so they skip JSON parsing here and use
// express.raw() on their own routes.
export function isRawBodyPath(path: string): boolean {
  return path.startsWith("/api/webhooks/") || /^\/api\/vapi\/[^/]+\/tools$/.test(path);
}

function jsonExceptRawRoutes(): express.RequestHandler {
  const parseJson = express.json({ limit: "1mb" });
  return (req, res, next) => {
    if (isRawBodyPath(req.path)) return next();
    parseJson(req, res, next);
  };
}
