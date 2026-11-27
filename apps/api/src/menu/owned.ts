import { normalizeText } from "@readback/verifier";
import type { PrismaClient } from "../db.js";
import { HttpError } from "../errors.js";
import { duplicateItem, notFound } from "./db-errors.js";

// Lookups scoped to one restaurant. A row of another restaurant is reported as 404, exactly
// like a row that does not exist, so ids are never confirmed across tenants.
// Updates and deletes put the same filter in their own `where` clause; these helpers are for
// checking a parent before adding a child to it.

export async function assertOwnedItem(prisma: PrismaClient, restaurantId: string, id: string) {
  const item = await prisma.menuItem.findFirst({
    where: { id, restaurantId },
    select: { id: true },
  });
  if (!item) throw notFound("Menu item");
}

export async function findOwnedGroup(prisma: PrismaClient, restaurantId: string, id: string) {
  const group = await prisma.modifierGroup.findFirst({
    where: { id, menuItem: { restaurantId } },
    select: { minSelect: true, maxSelect: true },
  });
  if (!group) throw notFound("Modifier group");
  return group;
}

// Normalized text for matching. Text without any letter or digit could never match.
export function normalizeName(text: string): string {
  const normalized = normalizeText(text);
  if (normalized === "") {
    throw new HttpError(400, "VALIDATION_ERROR", `"${text}" has no letters or digits`);
  }
  return normalized;
}

// The database only blocks identical names; the matcher also treats "Coke!" and "coke" as one,
// so the API (like the import) refuses those too.
export async function assertItemNameFree(
  prisma: PrismaClient,
  restaurantId: string,
  name: string,
  exceptId?: string,
) {
  const normalized = normalizeName(name);
  const others = await prisma.menuItem.findMany({
    where: { restaurantId, NOT: { id: exceptId ?? "" } },
    select: { name: true },
  });
  if (others.some((other) => normalizeText(other.name) === normalized)) {
    throw new HttpError(409, duplicateItem.code, duplicateItem.message);
  }
}
