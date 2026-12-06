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
// `demoEmail` replaces the demo owner's address (the public demo shows its own login). Its password
// is public, so every seeded login is then read-only: it can review findings, not change setup.
export async function seed(prisma: PrismaClient, password: string, demoEmail?: string): Promise<void> {
  const passwordHash = await hashPassword(password);
  const readOnly = demoEmail !== undefined;

  for (const { ownerEmail, ...restaurant } of seedRestaurants(demoEmail)) {
    const existing = await prisma.user.findUnique({ where: { email: ownerEmail } });
    if (existing) {
      await prisma.user.update({ where: { id: existing.id }, data: { passwordHash, readOnly } });
      continue;
    }
    await prisma.restaurant.create({
      data: { ...restaurant, users: { create: { email: ownerEmail, passwordHash, readOnly } } },
    });
  }
  await seedDemoMenu(prisma, demoEmail ?? SEED_RESTAURANTS[0].ownerEmail);
}

export function seedRestaurants(demoEmail?: string) {
  const [demo, ...others] = SEED_RESTAURANTS;
  return [{ ...demo, ownerEmail: demoEmail ?? demo.ownerEmail }, ...others];
}

// Loads the demo menu only into an empty one, so re-seeding never wipes edits.
async function seedDemoMenu(prisma: PrismaClient, ownerEmail: string): Promise<void> {
  const { restaurantId } = await prisma.user.findUniqueOrThrow({ where: { email: ownerEmail } });
  const existingItems = await prisma.menuItem.count({ where: { restaurantId } });
  if (existingItems > 0) return;
  await importMenu(prisma, restaurantId, menuImportSchema.parse(dhakaMenu));
}

async function main(): Promise<void> {
  if (existsSync(".env")) process.loadEnvFile(".env");
  const { DATABASE_URL, SEED_DEMO_PASSWORD, SEED_DEMO_EMAIL } = process.env;
  if (!DATABASE_URL) throw new Error("DATABASE_URL is not set");
  if (!SEED_DEMO_PASSWORD || SEED_DEMO_PASSWORD.length < 8) {
    throw new Error("SEED_DEMO_PASSWORD must be set in .env (at least 8 characters)");
  }

  const prisma = createPrismaClient(DATABASE_URL);
  try {
    const demoEmail = SEED_DEMO_EMAIL || undefined;
    await seed(prisma, SEED_DEMO_PASSWORD, demoEmail);
    console.log(`Seeded: ${seedRestaurants(demoEmail).map((r) => r.ownerEmail).join(", ")}`);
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
