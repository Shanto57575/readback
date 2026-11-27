import type { MenuImport } from "@readback/shared";
import type { PrismaClient } from "../db.js";
import { buildMenuRows } from "./menu-rows.js";

// Replaces one restaurant's whole menu in a single transaction: either the new menu is fully
// there, or the old one is untouched. One insert per table keeps big menus fast.
export async function importMenu(
  prisma: PrismaClient,
  restaurantId: string,
  menu: MenuImport,
): Promise<void> {
  const rows = buildMenuRows(restaurantId, menu);

  await prisma.$transaction(
    async (tx) => {
      // Deleting items cascades to their aliases, groups and modifiers.
      await tx.menuItem.deleteMany({ where: { restaurantId } });
      await tx.menuItem.createMany({ data: rows.items });
      await tx.menuAlias.createMany({ data: rows.aliases });
      await tx.modifierGroup.createMany({ data: rows.groups });
      await tx.modifier.createMany({ data: rows.modifiers });
    },
    // The default 5 s is too short for a remote database that was asleep.
    { timeout: 20_000 },
  );
}
