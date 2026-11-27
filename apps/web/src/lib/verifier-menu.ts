import type { MenuResponse } from "@readback/shared";
import type { Menu } from "@readback/verifier";

// GET /api/menu -> the verifier's Menu. The verifier is pure, so it runs in the browser too.
export function toVerifierMenu(menu: MenuResponse): Menu {
  return {
    items: menu.items.map((item) => ({
      id: item.id,
      name: item.name,
      category: item.category,
      basePrice: item.basePrice,
      available: item.available,
      aliases: item.aliases.map((alias) => alias.alias),
      modifierGroups: item.modifierGroups,
    })),
  };
}
