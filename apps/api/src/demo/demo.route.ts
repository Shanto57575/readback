import { randomUUID } from "node:crypto";
import { Router } from "express";
import { z } from "zod";
import { refuseIfLimited, type RateLimiter } from "../auth/rate-limit.js";
import { getAuth, requireAuth } from "../auth/require-auth.js";
import type { PrismaClient } from "../db.js";
import { HttpError } from "../errors.js";
import type { EventProcessor } from "../processing/event-processor.js";
import { ensureVapiConnection } from "../vapi/ensure-connection.js";
import { buildReplayRequest, type ReplayRequest } from "../vapi/replay-request.js";
import { DEMO_SCENARIOS, trafficFor } from "./scenarios.js";

// Sends one simulated request to our own Vapi routes and returns the status code.
export type DemoSender = (request: ReplayRequest) => Promise<number>;

type Deps = {
  prisma: PrismaClient;
  secretEncKey: Buffer;
  processor: EventProcessor;
  enabled: boolean; // DEMO_MODE=true
  send: DemoSender;
  limiter: RateLimiter; // simulations per restaurant
};

const simulateSchema = z.object({ scenario: z.string().optional() });

// Demo mode: "Simulate call" pushes a scenario through the real tool and webhook routes, signed
// like Vapi, so a demo works with zero voice credit. Off unless DEMO_MODE=true.
export function createDemoRouter({ prisma, secretEncKey, processor, enabled, send, limiter }: Deps): Router {
  const router = Router();

  router.get("/api/demo", requireAuth(prisma), (_req, res) => {
    res.json({ enabled, scenarios: enabled ? DEMO_SCENARIOS.map(({ id, name }) => ({ id, name })) : [] });
  });

  router.post("/api/demo/simulate", requireAuth(prisma), async (req, res) => {
    if (!enabled) throw new HttpError(404, "NOT_FOUND", "Demo mode is off");
    const { restaurantId } = getAuth(req);
    refuseIfLimited(res, [[limiter, restaurantId]]);
    limiter.hit(restaurantId);
    const { scenario: wanted } = simulateSchema.parse(req.body ?? {});
    const scenario = wanted
      ? DEMO_SCENARIOS.find((candidate) => candidate.id === wanted)
      : DEMO_SCENARIOS[Math.floor(Math.random() * DEMO_SCENARIOS.length)];
    if (!scenario) throw new HttpError(400, "VALIDATION_ERROR", "Unknown scenario");

    const connection = await ensureVapiConnection(prisma, restaurantId, secretEncKey);
    const providerCallId = `demo-${scenario.id}-${randomUUID().slice(0, 8)}`;
    for (const payload of trafficFor(scenario, providerCallId, Date.now())) {
      const status = await send(buildReplayRequest(payload, connection, "", Date.now()));
      if (status !== 200) throw new HttpError(502, "DEMO_FAILED", `Simulated request failed with ${status}`);
    }
    // The webhook answers before processing; wait so the dashboard shows the result at once.
    await processor.whenIdle();

    const call = await prisma.call.findUnique({
      where: { restaurantId_providerCallId: { restaurantId, providerCallId } },
      select: { id: true },
    });
    res.status(201).json({ callId: call?.id ?? null, providerCallId, scenario: { id: scenario.id, name: scenario.name } });
  });

  return router;
}

// The real sender: an HTTP request to this same server.
export function httpSender(baseUrl: string): DemoSender {
  return async (request) => {
    const res = await fetch(`${baseUrl}${request.url}`, { method: "POST", headers: request.headers, body: request.body });
    await res.arrayBuffer();
    return res.status;
  };
}
