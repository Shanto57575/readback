import type { Menu } from "@readback/verifier";
import type { PrismaClient } from "../db.js";

// The restaurant's menu in the verifier's shape, in display order (the verifier's fuzzy
// tie-break picks the item listed first).
export async function loadVerifierMenu(prisma: PrismaClient, restaurantId: string): Promise<Menu> {
  const byPosition = [{ position: "asc" as const }, { id: "asc" as const }];
  const items = await prisma.menuItem.findMany({
    where: { restaurantId },
    orderBy: byPosition,
    include: {
      aliases: { select: { alias: true } },
      modifierGroups: { orderBy: byPosition, include: { modifiers: { orderBy: byPosition } } },
    },
  });
  return {
    items: items.map((item) => ({
      id: item.id,
      name: item.name,
      category: item.category,
      basePrice: item.basePrice,
      available: item.available,
      aliases: item.aliases.map((alias) => alias.alias),
      modifierGroups: item.modifierGroups.map((group) => ({
        id: group.id,
        name: group.name,
        required: group.required,
        minSelect: group.minSelect,
        maxSelect: group.maxSelect,
        modifiers: group.modifiers.map(({ id, name, priceDelta, available, aliases }) => ({
          id,
          name,
          priceDelta,
          available,
          aliases,
        })),
      })),
    })),
  };
}
