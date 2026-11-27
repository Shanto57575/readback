import { findingsQuerySchema, reviewFindingSchema } from "@readback/shared";
import { Router } from "express";
import { getAuth } from "../auth/require-auth.js";
import type { PrismaClient } from "../db.js";
import { translateDbError } from "../menu/db-errors.js";
import { createdAtRange } from "./date-range.js";
import { afterCursor, newestFirst, toPage } from "./pagination.js";
import { findingCallSelect, toFinding } from "./read-mappers.js";

// Mounted at /api/findings behind requireAuth: the review queue.
export function createFindingsRouter(prisma: PrismaClient): Router {
  const router = Router();

  router.get("/", async (req, res) => {
    const { restaurantId } = getAuth(req);
    const query = findingsQuerySchema.parse(req.query);
    const rows = await prisma.finding.findMany({
      where: {
        restaurantId,
        ...(query.status ? { reviewStatus: query.status } : {}),
        ...(query.severity ? { severity: query.severity } : {}),
        ...(query.code ? { code: query.code } : {}),
        call: createdAtRange(query),
        ...afterCursor(query.cursor),
      },
      orderBy: newestFirst,
      take: query.limit + 1,
      include: findingCallSelect,
    });
    const { limit } = query;
    res.json(toPage(rows, limit, toFinding));
  });

  // Reviewing stamps the time; reopening clears it.
  router.patch("/:id", async (req, res) => {
    const { restaurantId } = getAuth(req);
    const { reviewStatus } = reviewFindingSchema.parse(req.body);
    const query = prisma.finding.update({
      where: { id: req.params.id, restaurantId },
      data: { reviewStatus, reviewedAt: reviewStatus === "open" ? null : new Date() },
      include: findingCallSelect,
    });
    res.json({ finding: toFinding(await translateDbError(query, "Finding")) });
  });

  return router;
}
