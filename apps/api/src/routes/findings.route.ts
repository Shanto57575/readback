import { findingsQuerySchema, reviewFindingSchema } from "@readback/shared";
import { Router } from "express";
import { getAuth } from "../auth/require-auth.js";
import type { PrismaClient } from "../db.js";
import { translateDbError } from "../menu/db-errors.js";
import { afterCursor, newestFirst, toPage } from "./pagination.js";
import { toFinding } from "./read-mappers.js";

// Mounted at /api/findings behind requireAuth: the review queue.
export function createFindingsRouter(prisma: PrismaClient): Router {
  const router = Router();

  router.get("/", async (req, res) => {
    const { restaurantId } = getAuth(req);
    const { cursor, limit, status } = findingsQuerySchema.parse(req.query);
    const rows = await prisma.finding.findMany({
      where: { restaurantId, ...(status ? { reviewStatus: status } : {}), ...afterCursor(cursor) },
      orderBy: newestFirst,
      take: limit + 1,
    });
    res.json(toPage(rows, limit, toFinding));
  });

  // Reviewing stamps the time; reopening clears it.
  router.patch("/:id", async (req, res) => {
    const { restaurantId } = getAuth(req);
    const { reviewStatus } = reviewFindingSchema.parse(req.body);
    const query = prisma.finding.update({
      where: { id: req.params.id, restaurantId },
      data: { reviewStatus, reviewedAt: reviewStatus === "open" ? null : new Date() },
    });
    res.json({ finding: toFinding(await translateDbError(query, "Finding")) });
  });

  return router;
}
