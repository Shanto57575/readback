import { z } from "zod";
import {
  basePriceSchema,
  modifierAliasesSchema,
  groupFields,
  hasValidSelectRange,
  menuNameSchema,
  priceDeltaSchema,
  selectRangeError,
} from "./menu.schema.js";

// The file format of POST /api/menu/import: a whole menu without ids.
// Objects are strict, so a typo like "avaliable" is an error instead of being silently ignored.

const importModifierSchema = z.strictObject({
  name: menuNameSchema,
  priceDelta: priceDeltaSchema.default(0),
  available: z.boolean().default(true),
  aliases: modifierAliasesSchema.default([]),
});

const importGroupSchema = z
  .strictObject({
    name: groupFields.name,
    required: groupFields.required.default(false),
    minSelect: groupFields.minSelect.default(0),
    maxSelect: groupFields.maxSelect.default(1),
    modifiers: z.array(importModifierSchema).min(1, "needs at least one modifier").max(50),
  })
  .refine(hasValidSelectRange, selectRangeError());

const importItemSchema = z.strictObject({
  name: menuNameSchema,
  category: menuNameSchema,
  basePrice: basePriceSchema,
  available: z.boolean().default(true),
  aliases: z.array(menuNameSchema).max(30).default([]),
  modifierGroups: z.array(importGroupSchema).max(20).default([]),
});

export const menuImportSchema = z.strictObject({
  items: z.array(importItemSchema).min(1, "needs at least one item").max(500),
});

export type MenuImportInput = z.input<typeof menuImportSchema>;
export type MenuImport = z.output<typeof menuImportSchema>;
