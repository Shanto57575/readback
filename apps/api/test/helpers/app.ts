import type { Logger } from "pino";
import request from "supertest";
import { createApp } from "../../src/app.js";
import { createRateLimiter, type AppLimiters } from "../../src/auth/rate-limit.js";
import { parseEncKey } from "../../src/crypto/secret-box.js";
import { createLogger } from "../../src/logger.js";
import { createEventProcessor, type EventProcessor } from "../../src/processing/event-processor.js";
import type { RecordingLink } from "../../src/vapi/recording.js";
import { getTestPrisma } from "./db.js";

export const TEST_WEB_ORIGIN = "http://localhost:5173";
export const TEST_PASSWORD = "correct horse battery";
export const TEST_PUBLIC_API_URL = "http://api.test.local";
// A fixed, test-only key (never a real one) so tests can decrypt what the API stored.
export const TEST_ENC_KEY = parseEncKey("0123456789abcdef".repeat(4));

export const testLogger = createLogger("test");

// The real app wired to the test database, with logging silenced. Pass a processor to control
// when webhook events are processed; by default they are processed for real.
export function createTestApp(processor?: EventProcessor, options: { demo?: boolean; voiceBudgetMicros?: number; vapiCaptureDir?: string; recordingLink?: RecordingLink; limiters?: AppLimiters; logger?: Logger } = {}) {
  // Demo traffic is sent to this same app through Supertest instead of a real port.
  const send = async (r: { url: string; headers: Record<string, string>; body: string }) =>
    (await request(app).post(r.url).set(r.headers).send(r.body)).status;
  const app = createApp({
    prisma: getTestPrisma(),
    logger: options.logger ?? testLogger,
    webOrigin: TEST_WEB_ORIGIN,
    sessionSecret: "test-session-secret-that-is-at-least-32-chars",
    isProduction: false,
    secretEncKey: TEST_ENC_KEY,
    publicApiUrl: TEST_PUBLIC_API_URL,
    processor: processor ?? createEventProcessor(getTestPrisma(), testLogger),
    demo: options.demo ? { enabled: true, send } : undefined,
    voiceBudgetMicros: options.voiceBudgetMicros,
    vapiCaptureDir: options.vapiCaptureDir,
    recordingLink: options.recordingLink,
    limiters: options.limiters ?? looseLimiters(),
  });
  return app;
}

// Tests register many owners from one IP; only the rate-limit tests use real limits.
export function looseLimiters(): AppLimiters {
  const loose = () => createRateLimiter({ limit: 1_000_000, windowMs: 60_000 });
  return { loginFailuresPerEmail: loose(), loginsPerIp: loose(), registersPerIp: loose(), simulationsPerRestaurant: loose() };
}

// A supertest agent keeps cookies between requests, like a browser.
export type Agent = ReturnType<typeof request.agent>;

// Registers a new restaurant + owner and returns a logged-in agent plus the response body.
export async function registerOwner(app: ReturnType<typeof createTestApp>, email: string) {
  const agent = request.agent(app);
  const res = await agent
    .post("/api/auth/register")
    .set("Origin", TEST_WEB_ORIGIN)
    .send({ restaurantName: `Restaurant of ${email}`, email, password: TEST_PASSWORD });
  if (res.status !== 201) throw new Error(`register failed: ${res.status} ${JSON.stringify(res.body)}`);
  return { agent, me: res.body as { user: { id: string }; restaurant: { id: string } } };
}
