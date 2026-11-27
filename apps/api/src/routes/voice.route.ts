import type { VoiceBudgetResponse } from "@readback/shared";
import { Router } from "express";
import { getAuth } from "../auth/require-auth.js";
import type { PrismaClient } from "../db.js";
import { spentOnDay } from "../processing/spend.js";

type Deps = { prisma: PrismaClient; budgetMicros: number; now?: () => Date };

// Mounted at /api/voice behind requireAuth. The dashboard asks before every test call; the
// day's spend grows as end-of-call reports (with their cost) are processed.
export function createVoiceRouter({ prisma, budgetMicros, now = () => new Date() }: Deps): Router {
  const router = Router();

  router.get("/budget", async (req, res) => {
    const { restaurantId } = getAuth(req);
    const spentMicros = await spentOnDay(prisma, restaurantId, now());
    const body: VoiceBudgetResponse = { spentMicros, limitMicros: budgetMicros, allowed: spentMicros < budgetMicros };
    res.json(body);
  });

  return router;
}
