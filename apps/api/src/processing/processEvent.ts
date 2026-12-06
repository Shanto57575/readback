import { verifyCall, type Finding } from "@readback/verifier";
import type { Logger } from "pino";
import type { PrismaClient } from "../db.js";
import type { Prisma } from "../generated/prisma/client.js";
import { loadVerifierMenu } from "../menu/verifier-menu.js";
import { parseTicketLines } from "../tickets/ticket-lines.js";
import { vapiAdapter } from "../vapi/adapter.js";
import type { NormalizedCall } from "../vapi/types.js";
import { upsertCall } from "./call-upsert.js";
import { buildSnapshots, type SnapshotKind, type Snapshots } from "./snapshots.js";

type Tx = Prisma.TransactionClient;
const KINDS: SnapshotKind[] = ["requested", "confirmed", "sent"];
// uuid v7 ids grow with time, so they break ties between rows created in the same millisecond.
const LATEST_FIRST: { createdAt?: "desc"; id?: "desc" }[] = [{ createdAt: "desc" }, { id: "desc" }];

// Raw stored event -> call, snapshots and findings. Never throws: a failure is written to the
// event (error + attempts) and the retry loop tries it again later.
export async function processEvent(prisma: PrismaClient, logger: Logger, eventId: string): Promise<void> {
  const event = await prisma.webhookEvent.findUnique({
    where: { id: eventId },
    include: { connection: { select: { restaurantId: true, restaurant: { select: { currency: true } } } } },
  });
  if (!event || event.processedAt) return;

  const started = performance.now();
  try {
    const normalized = vapiAdapter.normalize(event.payload);
    const { restaurantId, restaurant } = event.connection;
    if (normalized) await applyEvent(prisma, logger, restaurantId, restaurant.currency, normalized);
    await prisma.webhookEvent.update({
      where: { id: eventId },
      data: { processedAt: new Date(), error: null, attempts: { increment: 1 } },
    });
    // Compare with the webhook's responseTime in the request log: the 200 went out first.
    const processingMs = Math.round(performance.now() - started);
    logger.info({ eventId, type: event.type, processingMs }, "webhook event processed");
  } catch (err) {
    const error = (err instanceof Error ? err.message : String(err)).slice(0, 1000);
    await prisma.webhookEvent.update({ where: { id: eventId }, data: { error, attempts: { increment: 1 } } });
    logger.warn({ eventId, error }, "webhook event processing failed");
  }
}

async function applyEvent(
  prisma: PrismaClient,
  logger: Logger,
  restaurantId: string,
  currency: string,
  event: NormalizedCall,
): Promise<void> {
  if (event.eventType !== "end-of-call-report") {
    await upsertCall(prisma, restaurantId, event);
    return;
  }

  const menu = await loadVerifierMenu(prisma, restaurantId);
  // Call, snapshots and findings change together or not at all.
  await prisma.$transaction(
    async (tx) => {
      const call = await upsertCall(tx, restaurantId, event);
      const latest = { where: { restaurantId, providerCallId: event.providerCallId }, orderBy: LATEST_FIRST };
      const ticket = await tx.kitchenTicket.findFirst(latest);
      const quote = await tx.orderQuote.findFirst(latest);
      const tools = {
        ticket: ticket ? parseTicketLines(ticket.items) : null,
        quote: quote ? parseTicketLines(quote.items) : null,
      };
      const snapshots = buildSnapshots(event, currency, tools, logger);
      await replaceSnapshots(tx, call.id, snapshots);

      const findings = verifyCall({
        requested: snapshots.requested?.order,
        confirmed: snapshots.confirmed?.order,
        sent: snapshots.sent?.order,
        menu,
        ticketCreated: ticket !== null,
      });
      await replaceFindings(tx, restaurantId, call.id, findings);
    },
    { timeout: 20_000 },
  );
}

// A call can be processed again (a late real report after reconcile, a retry). That must not
// undo a reviewer's work: a new finding with the same code and message keeps the old review.
async function replaceFindings(tx: Tx, restaurantId: string, callId: string, findings: Finding[]): Promise<void> {
  const reviewed = await tx.finding.findMany({
    where: { callId, reviewStatus: { not: "open" } },
    select: { code: true, message: true, reviewStatus: true, reviewedAt: true },
  });
  const reviewOf = new Map(reviewed.map((finding) => [`${finding.code}|${finding.message}`, finding]));

  await tx.finding.deleteMany({ where: { callId } });
  await tx.finding.createMany({
    data: findings.map(({ code, severity, message, evidence }) => {
      const review = reviewOf.get(`${code}|${message}`);
      return {
        restaurantId,
        callId,
        code,
        severity,
        message,
        evidence: evidence as Prisma.InputJsonValue,
        reviewStatus: review?.reviewStatus ?? "open",
        reviewedAt: review?.reviewedAt ?? null,
      };
    }),
  });
}

async function replaceSnapshots(tx: Tx, callId: string, snapshots: Snapshots): Promise<void> {
  for (const kind of KINDS) {
    const snapshot = snapshots[kind];
    if (!snapshot) {
      await tx.orderSnapshot.deleteMany({ where: { callId, kind } });
      continue;
    }
    const data = {
      items: snapshot.order.lines as Prisma.InputJsonValue,
      statedTotal: snapshot.order.statedTotal ?? null,
      source: snapshot.source,
    };
    await tx.orderSnapshot.upsert({
      where: { callId_kind: { callId, kind } },
      create: { callId, kind, ...data },
      update: data,
    });
  }
}
