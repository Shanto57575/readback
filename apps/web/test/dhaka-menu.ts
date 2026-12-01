import { menuImportSchema, type MenuResponse } from "@readback/shared";
import dhakaMenuFile from "@readback/shared/fixtures/dhaka-burger-house.menu.json";

// The shared demo menu as GET /api/menu would return it, with readable ids.
const slug = (text: string) => text.toLowerCase().replace(/[^a-z0-9]+/g, "-");

export function dhakaMenuResponse(): MenuResponse {
  const file = menuImportSchema.parse(dhakaMenuFile);
  return {
    items: file.items.map((item) => {
      const itemId = slug(item.name);
      return {
        id: itemId,
        name: item.name,
        category: item.category,
        basePrice: item.basePrice,
        available: item.available,
        aliases: item.aliases.map((alias, index) => ({ id: `${itemId}-alias-${index}`, alias })),
        modifierGroups: item.modifierGroups.map((group) => {
          const groupId = `${itemId}/${slug(group.name)}`;
          return {
            id: groupId,
            name: group.name,
            required: group.required,
            minSelect: group.minSelect,
            maxSelect: group.maxSelect,
            modifiers: group.modifiers.map((m) => ({ id: `${groupId}/${slug(m.name)}`, name: m.name, priceDelta: m.priceDelta, available: m.available, aliases: m.aliases })),
          };
        }),
      };
    }),
  };
}
