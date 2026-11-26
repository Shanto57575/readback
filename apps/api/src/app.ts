import cookieParser from "cookie-parser";
import cors from "cors";
import express, { type Express } from "express";
import type { Logger } from "pino";
import { pinoHttp } from "pino-http";
import type { PrismaClient } from "./db.js";
import { errorHandler, notFoundHandler } from "./errors.js";
import { createHealthRouter } from "./routes/health.route.js";

export type AppDeps = {
  prisma: PrismaClient;
  logger: Logger;
  webOrigin: string;
};

export function createApp({ prisma, logger, webOrigin }: AppDeps): Express {
  const app = express();
  app.disable("x-powered-by");

  app.use(pinoHttp({ logger }));
  // An array makes `cors` send the allow-origin header only when the request's Origin matches.
  app.use(cors({ origin: [webOrigin], credentials: true }));
  app.use(cookieParser());
  app.use(jsonExceptWebhooks());

  app.use(createHealthRouter(() => prisma.$queryRaw`SELECT 1`));

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}

// Webhook routes (phase 2) need the raw body to verify signatures, so they skip JSON parsing.
function jsonExceptWebhooks(): express.RequestHandler {
  const parseJson = express.json({ limit: "1mb" });
  return (req, res, next) => {
    if (req.path.startsWith("/api/webhooks/")) return next();
    parseJson(req, res, next);
  };
}
