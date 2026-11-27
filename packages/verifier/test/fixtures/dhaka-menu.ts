import { menuImportSchema } from "@readback/shared";
import dhakaMenuFile from "@readback/shared/fixtures/dhaka-burger-house.menu.json" with { type: "json" };
import type { Menu } from "../../src/types.js";

// The shared demo menu (the same file the API seeds), turned into the verifier's Menu with
// readable ids such as "chicken-burger" and "chicken-burger/extras/extra-cheese".

const slug = (text: string) => text.toLowerCase().replace(/[^a-z0-9]+/g, "-");

export function loadDhakaMenu(): Menu {
  const file = menuImportSchema.parse(dhakaMenuFile);
  return {
    items: file.items.map((item) => {
      const itemId = slug(item.name);
      return {
        ...item,
        id: itemId,
        modifierGroups: item.modifierGroups.map((group) => {
          const groupId = `${itemId}/${slug(group.name)}`;
          return {
            ...group,
            id: groupId,
            modifiers: group.modifiers.map((m) => ({ ...m, id: `${groupId}/${slug(m.name)}` })),
          };
        }),
      };
    }),
  };
}
