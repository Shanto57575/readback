import { findingsQuerySchema, reviewFindingSchema } from "@readback/shared";
import { Router } from "express";
import { getAuth } from "../auth/require-auth.js";
import type { PrismaClient } from "../db.js";
import { translateDbError } from "../menu/db-errors.js";
import { createdAtRange } from "./date-range.js";
import { afterCursor, countForPage, newestFirst, pageWindow, toPage } from "./pagination.js";
import { findingCallSelect, toFinding } from "./read-mappers.js";

// Mounted at /api/findings behind requireAuth: the review queue.
export function createFindingsRouter(prisma: PrismaClient): Router {
  const router = Router();

  router.get("/", async (req, res) => {
    const { restaurantId } = getAuth(req);
    const query = findingsQuerySchema.parse(req.query);
    const where = {
      restaurantId,
      ...(query.status ? { reviewStatus: query.status } : {}),
      ...(query.severity ? { severity: query.severity } : {}),
      ...(query.code ? { code: query.code } : {}),
      call: createdAtRange(query),
    };
    const [rows, total] = await Promise.all([
      prisma.finding.findMany({
        where: { ...where, ...afterCursor(query) },
        orderBy: newestFirst,
        ...pageWindow(query),
        include: findingCallSelect,
      }),
      countForPage(query, () => prisma.finding.count({ where })),
    ]);
    res.json(toPage(rows, query, toFinding, total));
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
