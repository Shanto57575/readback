import { existsSync } from "node:fs";
import { createApp } from "./app.js";
import { createPrismaClient } from "./db.js";
import { parseEncKey } from "./crypto/secret-box.js";
import { parseEnv, publicApiUrlOf } from "./env.js";
import { createLogger } from "./logger.js";

// Values already set in the shell win over .env (Node's loader never overrides them).
if (existsSync(".env")) process.loadEnvFile(".env");

const env = parseEnv(process.env);
const logger = createLogger(env.NODE_ENV);
const prisma = createPrismaClient(env.DATABASE_URL);
const app = createApp({
  prisma,
  logger,
  webOrigin: env.WEB_ORIGIN,
  sessionSecret: env.SESSION_SECRET,
  isProduction: env.NODE_ENV === "production",
  secretEncKey: parseEncKey(env.SECRET_ENC_KEY),
  publicApiUrl: publicApiUrlOf(env),
});

const server = app.listen(env.PORT, () => {
  logger.info(`API listening on http://localhost:${env.PORT}`);
});

async function shutdown(signal: string): Promise<void> {
  logger.info(`${signal} received, shutting down`);
  server.close();
  await prisma.$disconnect();
  process.exit(0);
}

process.on("SIGINT", () => void shutdown("SIGINT"));
process.on("SIGTERM", () => void shutdown("SIGTERM"));
