import { randomUUIDv7 } from "node:crypto";
import type { MenuImport } from "@readback/shared";
import { normalizeText } from "@readback/verifier";
import { HttpError } from "../errors.js";

type ImportItem = MenuImport["items"][number];

// Flat rows for the four menu tables, with ids chosen here so children can point at parents.
export type MenuRows = ReturnType<typeof buildMenuRows>;

// Pure: turns an import file into database rows, rejecting names or aliases that would make
// matching ambiguous.
export function buildMenuRows(restaurantId: string, menu: MenuImport) {
  assertUnique(
    "DUPLICATE_ITEM",
    "Item name",
    menu.items.map((item) => item.name),
  );
  assertUnique(
    "DUPLICATE_ALIAS",
    "Alias",
    menu.items.flatMap((item) => item.aliases),
  );

  const items = menu.items.map((source) => ({ id: randomUUIDv7(), source }));
  const groups = items.flatMap((item) =>
    item.source.modifierGroups.map((source) => ({ id: randomUUIDv7(), menuItemId: item.id, source })),
  );

  return {
    items: items.map(({ id, source }) => itemRow(id, restaurantId, source)),
    aliases: items.flatMap(({ id, source }) =>
      source.aliases.map((alias) => ({
        restaurantId,
        menuItemId: id,
        alias,
        normalized: normalizeText(alias),
      })),
    ),
    groups: groups.map(({ id, menuItemId, source }) => {
      const { name, required, minSelect, maxSelect } = source;
      return { id, menuItemId, name, required, minSelect, maxSelect };
    }),
    modifiers: groups.flatMap(({ id, source }) =>
      source.modifiers.map((modifier) => ({ groupId: id, ...modifier })),
    ),
  };
}

function itemRow(id: string, restaurantId: string, item: ImportItem) {
  const { name, category, basePrice, available } = item;
  return { id, restaurantId, name, category, basePrice, available };
}

// Compares after normalization: "Cheese-Burger" and "cheese burger" are the same text.
function assertUnique(code: string, label: string, texts: string[]): void {
  const seen = new Set<string>();
  for (const text of texts) {
    const normalized = normalizeText(text);
    if (normalized === "") {
      throw new HttpError(400, "VALIDATION_ERROR", `${label} "${text}" has no letters or digits`);
    }
    if (seen.has(normalized)) {
      throw new HttpError(409, code, `${label} "${text}" is used more than once`);
    }
    seen.add(normalized);
  }
}
