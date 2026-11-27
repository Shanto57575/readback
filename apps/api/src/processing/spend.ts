import type { PrismaClient } from "../db.js";
import type { Prisma } from "../generated/prisma/client.js";

type Tx = Prisma.TransactionClient | PrismaClient;

// Voice spend per restaurant per UTC day (DailySpend), for the VOICE_DAILY_BUDGET_USD guard.

// The UTC calendar day of a moment, as the Date a @db.Date column stores.
export function utcDay(at: Date): Date {
  return new Date(Date.UTC(at.getUTCFullYear(), at.getUTCMonth(), at.getUTCDate()));
}

// Adds a call's cost change to its day. Called inside the call upsert's transaction with the
// difference to the cost already stored, so a re-sent report never counts twice.
export async function recordSpend(tx: Tx, restaurantId: string, at: Date, deltaMicros: number): Promise<void> {
  if (deltaMicros === 0) return;
  const date = utcDay(at);
  await tx.dailySpend.upsert({
    where: { restaurantId_date: { restaurantId, date } },
    create: { restaurantId, date, spendMicros: deltaMicros },
    update: { spendMicros: { increment: deltaMicros } },
  });
}

export async function spentOnDay(prisma: PrismaClient, restaurantId: string, at: Date): Promise<number> {
  const row = await prisma.dailySpend.findUnique({
    where: { restaurantId_date: { restaurantId, date: utcDay(at) } },
  });
  return row?.spendMicros ?? 0;
}
