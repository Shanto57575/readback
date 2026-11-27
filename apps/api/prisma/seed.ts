import { existsSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { menuImportSchema } from "@readback/shared";
import dhakaMenu from "@readback/shared/fixtures/dhaka-burger-house.menu.json" with { type: "json" };
import { hashPassword } from "../src/auth/password.js";
import { createPrismaClient, type PrismaClient } from "../src/db.js";
import { importMenu } from "../src/menu/import-menu.js";

// Two restaurants: the demo one, and a second one used to check tenant isolation by hand.
export const SEED_RESTAURANTS = [
  {
    name: "Dhaka Burger House",
    currency: "BDT",
    timezone: "Asia/Dhaka",
    ownerEmail: "demo@readback.local",
  },
  {
    name: "Chattogram Pizza Co",
    currency: "BDT",
    timezone: "Asia/Dhaka",
    ownerEmail: "demo2@readback.local",
  },
] as const;

// Safe to run more than once: existing owners keep their restaurant and get the current password.
export async function seed(prisma: PrismaClient, password: string): Promise<void> {
  const passwordHash = await hashPassword(password);

  for (const { ownerEmail, ...restaurant } of SEED_RESTAURANTS) {
    const existing = await prisma.user.findUnique({ where: { email: ownerEmail } });
    if (existing) {
      await prisma.user.update({ where: { id: existing.id }, data: { passwordHash } });
      continue;
    }
    await prisma.restaurant.create({
      data: { ...restaurant, users: { create: { email: ownerEmail, passwordHash } } },
    });
  }
  await seedDemoMenu(prisma);
}

// Loads the demo menu only into an empty one, so re-seeding never wipes edits.
async function seedDemoMenu(prisma: PrismaClient): Promise<void> {
  const { restaurantId } = await prisma.user.findUniqueOrThrow({
    where: { email: SEED_RESTAURANTS[0].ownerEmail },
  });
  const existingItems = await prisma.menuItem.count({ where: { restaurantId } });
  if (existingItems > 0) return;
  await importMenu(prisma, restaurantId, menuImportSchema.parse(dhakaMenu));
}

async function main(): Promise<void> {
  if (existsSync(".env")) process.loadEnvFile(".env");
  const { DATABASE_URL, SEED_DEMO_PASSWORD } = process.env;
  if (!DATABASE_URL) throw new Error("DATABASE_URL is not set");
  if (!SEED_DEMO_PASSWORD || SEED_DEMO_PASSWORD.length < 8) {
    throw new Error("SEED_DEMO_PASSWORD must be set in .env (at least 8 characters)");
  }

  const prisma = createPrismaClient(DATABASE_URL);
  try {
    await seed(prisma, SEED_DEMO_PASSWORD);
    console.log(`Seeded: ${SEED_RESTAURANTS.map((r) => r.ownerEmail).join(", ")}`);
  } finally {
    await prisma.$disconnect();
  }
}

// Run only when executed directly (`prisma db seed`), not when imported by tests.
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((err: unknown) => {
    console.error(err instanceof Error ? err.message : err);
    process.exit(1);
  });
}
