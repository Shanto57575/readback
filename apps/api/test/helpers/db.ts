import { createPrismaClient, type PrismaClient } from "../../src/db.js";

let prisma: PrismaClient | undefined;

// One client per test file, created after the test env has been loaded and checked.
export function getTestPrisma(): PrismaClient {
  if (!prisma) {
    const url = process.env.DATABASE_URL;
    if (!url) throw new Error("DATABASE_URL is not set for tests");
    prisma = createPrismaClient(url);
  }
  return prisma;
}

// Empties every app table (keeps Prisma's migration history).
export async function resetDatabase(db: PrismaClient): Promise<void> {
  const rows = await db.$queryRaw<{ tablename: string }[]>`
    SELECT tablename FROM pg_tables
    WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'`;
  if (rows.length === 0) return;
  const tables = rows.map((row) => `"public"."${row.tablename}"`).join(", ");
  await db.$executeRawUnsafe(`TRUNCATE TABLE ${tables} RESTART IDENTITY CASCADE`);
}
