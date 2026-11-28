import express, { Router } from "express";
import type { Logger } from "pino";
import type { PrismaClient } from "../db.js";
import { HttpError } from "../errors.js";
import { Prisma } from "../generated/prisma/client.js";
import type { EventProcessor } from "../processing/event-processor.js";
import { vapiAdapter } from "./adapter.js";
import { capturePayload } from "./capture.js";
import { redactVapiPayload } from "./redact.js";
import { authenticateVapiRequest, parseJsonBody } from "./connection-auth.js";

type Deps = { prisma: PrismaClient; logger: Logger; secretEncKey: Buffer; processor: EventProcessor; captureDir?: string };

// Vapi server messages (architecture doc, section 6):
// verify -> store the raw event -> answer 200 -> process after the response.
// A duplicate (same connection + dedup key) is acknowledged with 200 and not stored again.
export function createWebhookRouter({ prisma, logger, secretEncKey, processor, captureDir }: Deps): Router {
  const router = Router();
  // The raw bytes are needed to check an HMAC signature, so JSON parsing happens here.
  const rawJson = express.raw({ type: () => true, limit: "5mb" });

  router.post("/api/webhooks/vapi/:connectionId", rawJson, async (req, res) => {
    const connection = await authenticateVapiRequest(prisma, secretEncKey, logger, req);
    // Our secret is copied into the body by Vapi: it is redacted before anything is kept.
    const payload = redactVapiPayload(parseJsonBody(req));
    await capturePayload(captureDir, "webhook", payload, logger);
    const envelope = vapiAdapter.envelope(payload);
    const dedupKey = vapiAdapter.dedupKey(payload);
    if (!envelope || !dedupKey) {
      throw new HttpError(400, "BAD_PAYLOAD", "Expected { message: { type, call: { id } } }");
    }

    let eventId: string;
    try {
      const event = await prisma.webhookEvent.create({
        data: { connectionId: connection.id, dedupKey, type: envelope.type, payload: payload as Prisma.InputJsonValue },
        select: { id: true },
      });
      eventId = event.id;
    } catch (err) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
        res.json({ ok: true, duplicate: true });
        return;
      }
      throw err;
    }

    res.json({ ok: true });
    processor.enqueue(eventId); // after the response: Vapi never waits for processing
  });

  return router;
}
