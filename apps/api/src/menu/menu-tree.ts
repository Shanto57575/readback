import type { MenuResponse } from "@readback/shared";
import type { PrismaClient } from "../db.js";

// What the API returns for each menu row. Routes use these selects, so internal columns
// (restaurantId, position, timestamps) never leave the server.

const BY_POSITION: { position?: "asc"; id?: "asc" }[] = [{ position: "asc" }, { id: "asc" }];

export const aliasSelect = { id: true, alias: true } as const;

export const modifierSelect = { id: true, name: true, priceDelta: true, available: true, aliases: true } as const;

export const groupSelect = {
  id: true,
  name: true,
  required: true,
  minSelect: true,
  maxSelect: true,
  modifiers: { select: modifierSelect, orderBy: BY_POSITION },
};

export const itemSelect = {
  id: true,
  name: true,
  category: true,
  basePrice: true,
  available: true,
  aliases: { select: aliasSelect, orderBy: { alias: "asc" as const } },
  modifierGroups: { select: groupSelect, orderBy: BY_POSITION },
};

export async function loadMenuTree(
  prisma: PrismaClient,
  restaurantId: string,
): Promise<MenuResponse> {
  const items = await prisma.menuItem.findMany({
    where: { restaurantId },
    select: itemSelect,
    orderBy: BY_POSITION,
  });
  return { items };
}
