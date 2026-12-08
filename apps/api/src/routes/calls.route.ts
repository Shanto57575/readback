import { callsQuerySchema, type CallDetail, type CallSummary } from "@readback/shared";
import { Router } from "express";
import { getAuth } from "../auth/require-auth.js";
import type { PrismaClient } from "../db.js";
import { notFound } from "../menu/db-errors.js";
import type { RecordingLink } from "../vapi/recording.js";
import { createdAtRange } from "./date-range.js";
import { toCallLatency } from "./latency.js";
import { afterCursor, countForPage, newestFirst, pageWindow, toPage } from "./pagination.js";
import { findingCallSelect, toCallBase, toFinding, toSnapshots, toTicket } from "./read-mappers.js";

type Severity = "high" | "medium" | "low";

function findingCountsOf(findings: { severity: Severity; reviewStatus: string }[]) {
  const counts = { high: 0, medium: 0, low: 0 };
  for (const finding of findings) counts[finding.severity] += 1;
  const open = findings.filter((finding) => finding.reviewStatus === "open").length;
  return { counts, open };
}

// Mounted at /api/calls behind requireAuth. Every query filters by the session's restaurantId.
// Without a recordingLink (no VAPI_PRIVATE_KEY) recordings are not available.
export function createCallsRouter(prisma: PrismaClient, recordingLink?: RecordingLink): Router {
  const router = Router();

  router.get("/", async (req, res) => {
    const { restaurantId } = getAuth(req);
    const query = callsQuerySchema.parse(req.query);
    const hasFindings = query.hasFindings === undefined ? {} : { findings: query.hasFindings ? { some: {} } : { none: {} } };
    const where = {
      restaurantId,
      ...hasFindings,
      ...(query.language ? { detectedLanguage: query.language } : {}),
      ...createdAtRange(query),
    };
    const [rows, total] = await Promise.all([
      prisma.call.findMany({
        where: { ...where, ...afterCursor(query) },
        orderBy: newestFirst,
        ...pageWindow(query),
        omit: { raw: true, transcriptOriginal: true, summaryEn: true, turnLatencies: true },
        include: {
          findings: { select: { severity: true, reviewStatus: true } },
          tickets: { select: { status: true }, orderBy: newestFirst, take: 1 },
        },
      }),
      countForPage(query, () => prisma.call.count({ where })),
    ]);
    const toSummary = (call: (typeof rows)[number]): CallSummary => {
      const { counts, open } = findingCountsOf(call.findings);
      return { ...toCallBase(call), openFindings: open, findingCounts: counts, ticketStatus: call.tickets[0]?.status ?? null };
    };
    res.json(toPage(rows, query, toSummary, total));
  });

  router.get("/:id", async (req, res) => {
    const { restaurantId } = getAuth(req);
    const call = await prisma.call.findFirst({
      where: { id: req.params.id, restaurantId },
      omit: { raw: true },
      include: {
        snapshots: true,
        // Postgres sorts an enum in declaration order: high, medium, low.
        findings: { orderBy: [{ severity: "asc" }, { id: "asc" }], include: findingCallSelect },
        tickets: { orderBy: newestFirst },
      },
    });
    if (!call) throw notFound("Call");

    const detail: CallDetail = {
      ...toCallBase(call),
      transcriptOriginal: call.transcriptOriginal,
      summaryEn: call.summaryEn,
      snapshots: toSnapshots(call.snapshots),
      findings: call.findings.map(toFinding),
      tickets: call.tickets.map(toTicket),
      latency: toCallLatency(call.turnLatencies),
    };
    res.json(detail);
  });

  // Redirects the <audio> player to a short-lived link for this call's recording.
  router.get("/:id/recording", async (req, res) => {
    const { restaurantId } = getAuth(req);
    const [call, connection] = await Promise.all([
      prisma.call.findFirst({ where: { id: req.params.id, restaurantId, recordingUrl: { not: null } }, select: { providerCallId: true } }),
      prisma.providerConnection.findUnique({ where: { restaurantId }, select: { assistantId: true } }),
    ]);
    const assistantId = connection?.assistantId;
    const link = call && assistantId && recordingLink ? await recordingLink(call.providerCallId, assistantId) : null;
    if (!link) throw notFound("Recording");
    res.set("Cache-Control", "no-store").redirect(302, link);
  });

  return router;
}
