import { statsQuerySchema, type StatsResponse } from "@readback/shared";
import { Router } from "express";
import { getAuth } from "../auth/require-auth.js";
import type { PrismaClient } from "../db.js";
import { createdAtRange } from "./date-range.js";

// Mounted at /api/stats behind requireAuth. All numbers cover the restaurant's calls recorded
// in the range (Call.createdAt), so the cards on the stats page always agree with each other.
export function createStatsRouter(prisma: PrismaClient): Router {
  const router = Router();

  router.get("/", async (req, res) => {
    const { restaurantId } = getAuth(req);
    const calls = { restaurantId, ...createdAtRange(statsQuerySchema.parse(req.query)) };
    const findings = { restaurantId, call: calls };

    const [totalCalls, ordersSubmitted, restaurant, topCodes, reviews, riskyCalls] = await Promise.all([
      prisma.call.count({ where: calls }),
      prisma.kitchenTicket.count({ where: { restaurantId, call: calls } }),
      prisma.restaurant.findUniqueOrThrow({ where: { id: restaurantId }, select: { currency: true } }),
      prisma.finding.groupBy({
        by: ["code"],
        where: findings,
        _count: { _all: true },
        orderBy: [{ _count: { code: "desc" } }, { code: "asc" }],
        take: 5,
      }),
      prisma.finding.groupBy({ by: ["reviewStatus"], where: findings, _count: { _all: true } }),
      prisma.call.findMany({
        where: { ...calls, findings: { some: { severity: "high" } } },
        select: {
          tickets: { select: { total: true }, orderBy: { id: "desc" }, take: 1 },
          snapshots: { where: { kind: "confirmed" }, select: { statedTotal: true } },
        },
      }),
    ]);

    const countOf = (status: string) => reviews.find((row) => row.reviewStatus === status)?._count._all ?? 0;
    const realErrors = countOf("confirmed_error");
    const reviewed = realErrors + countOf("false_positive");
    const body: StatsResponse = {
      totalCalls,
      ordersSubmitted,
      highSeverityCallRate: totalCalls === 0 ? 0 : riskyCalls.length / totalCalls,
      topCodes: topCodes.map((row) => ({ code: row.code, count: row._count._all })),
      reviewed,
      realErrors,
      falsePositiveRate: reviewed === 0 ? null : countOf("false_positive") / reviewed,
      // The ticket total when the kitchen got the order, else the total the agent read back.
      valueAtRisk: riskyCalls.reduce(
        (sum, call) => sum + (call.tickets[0]?.total ?? call.snapshots[0]?.statedTotal ?? 0),
        0,
      ),
      currency: restaurant.currency,
    };
    res.json(body);
  });

  return router;
}
