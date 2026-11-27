import { pageQuerySchema, type CallDetail } from "@readback/shared";
import { Router } from "express";
import { getAuth } from "../auth/require-auth.js";
import type { PrismaClient } from "../db.js";
import { notFound } from "../menu/db-errors.js";
import { afterCursor, newestFirst, toPage } from "./pagination.js";
import { toCallBase, toFinding, toSnapshots, toTicket } from "./read-mappers.js";

// Mounted at /api/calls behind requireAuth. Every query filters by the session's restaurantId.
export function createCallsRouter(prisma: PrismaClient): Router {
  const router = Router();

  router.get("/", async (req, res) => {
    const { restaurantId } = getAuth(req);
    const { cursor, limit } = pageQuerySchema.parse(req.query);
    const rows = await prisma.call.findMany({
      where: { restaurantId, ...afterCursor(cursor) },
      orderBy: newestFirst,
      take: limit + 1,
      omit: { raw: true, transcriptOriginal: true, summaryEn: true },
      include: { _count: { select: { findings: { where: { reviewStatus: "open" } } } } },
    });
    res.json(toPage(rows, limit, (call) => ({ ...toCallBase(call), openFindings: call._count.findings })));
  });

  router.get("/:id", async (req, res) => {
    const { restaurantId } = getAuth(req);
    const call = await prisma.call.findFirst({
      where: { id: req.params.id, restaurantId },
      omit: { raw: true },
      include: {
        snapshots: true,
        // Postgres sorts an enum in declaration order: high, medium, low.
        findings: { orderBy: [{ severity: "asc" }, { id: "asc" }] },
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
    };
    res.json(detail);
  });

  return router;
}
