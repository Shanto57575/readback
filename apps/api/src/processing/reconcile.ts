import type { Logger } from "pino";
import type { PrismaClient } from "../db.js";
import { Prisma } from "../generated/prisma/client.js";
import { redactVapiPayload } from "../vapi/redact.js";
import type { EventProcessor } from "./event-processor.js";

// Vapi does not retry webhooks unless told to, and a tunnel can be down. Reconciliation asks
// Vapi's API for the assistant's recent calls and rebuilds the end-of-call report of any ended
// call we never processed. It goes through the normal pipeline: a stored WebhookEvent with dedup
// key `reconcile:<callId>`, so running it twice never processes a call twice.

// Vapi's free tier keeps call data 14 days; 3 days covers a weekend of downtime.
export const RECONCILE_LOOKBACK_MS = 3 * 24 * 60 * 60 * 1000;
export const RECONCILE_INTERVAL_MS = 15 * 60 * 1000;

// The fields of Vapi's Call object we use (same names and values as the report: checked on a
// live call, see docs/verification-log.md).
export type VapiCall = {
  id: string;
  status?: string;
  endedReason?: string;
  startedAt?: string;
  endedAt?: string;
  cost?: number;
  artifact?: unknown;
  analysis?: unknown;
};

export type ListCalls = (assistantId: string, createdAfter: Date) => Promise<VapiCall[]>;

type Deps = { prisma: PrismaClient; processor: EventProcessor; logger: Logger; listCalls: ListCalls; now: Date };

// Returns how many calls were recovered.
export async function reconcileCalls({ prisma, processor, logger, listCalls, now }: Deps): Promise<number> {
  const connections = await prisma.providerConnection.findMany({
    where: { provider: "vapi", assistantId: { not: null } },
    select: { id: true, assistantId: true },
  });
  let recovered = 0;
  for (const connection of connections) {
    const calls = await listCalls(connection.assistantId!, new Date(now.getTime() - RECONCILE_LOOKBACK_MS));
    for (const call of calls.filter((c) => c.status === "ended")) {
      const eventId = await storeIfMissing(prisma, connection.id, call);
      if (eventId) {
        processor.enqueue(eventId);
        recovered += 1;
        logger.warn({ providerCallId: call.id }, "reconciled a call whose end-of-call report never arrived");
      }
    }
  }
  return recovered;
}

async function storeIfMissing(prisma: PrismaClient, connectionId: string, call: VapiCall): Promise<string | null> {
  const seen = await prisma.webhookEvent.findFirst({
    where: { connectionId, dedupKey: { in: [`end-of-call-report:${call.id}`, `reconcile:${call.id}`] } },
    select: { id: true },
  });
  if (seen) return null;
  try {
    const event = await prisma.webhookEvent.create({
      data: { connectionId, dedupKey: `reconcile:${call.id}`, type: "end-of-call-report", payload: reportFromCall(call) },
      select: { id: true },
    });
    return event.id;
  } catch (err) {
    // Another run stored it at the same moment.
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") return null;
    throw err;
  }
}

// The end-of-call report the webhook would have carried, built from the Call object.
export function reportFromCall(call: VapiCall): Prisma.InputJsonValue {
  const message = {
    type: "end-of-call-report",
    call: { id: call.id },
    endedReason: call.endedReason,
    startedAt: call.startedAt,
    endedAt: call.endedAt,
    cost: call.cost,
    artifact: call.artifact,
    analysis: call.analysis,
  };
  // JSON drops undefined fields, as Vapi's own payloads do. Redacted like webhook payloads.
  return redactVapiPayload(JSON.parse(JSON.stringify({ message, reconciled: true }))) as Prisma.InputJsonValue;
}

// On startup (so calls missed while the server slept or restarted are recovered at boot) and
// every 15 minutes. Returns a function that stops the loop.
export function startReconcileLoop(run: () => Promise<number>, logger: Logger, intervalMs = RECONCILE_INTERVAL_MS) {
  const tick = () => void run().catch((err: unknown) => logger.error({ err }, "reconciliation failed"));
  tick();
  const timer = setInterval(tick, intervalMs);
  timer.unref(); // never keeps the process alive on its own
  return () => clearInterval(timer);
}
