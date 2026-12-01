import { z } from "zod";

// Request bodies for /api/menu/*. Prices are integers in minor units (4000 = 40.00).

// Far above any real dish, and safely inside the database's 32-bit integer.
export const MAX_PRICE = 100_000_000;
// The largest number of choices one modifier group can ask for or allow.
export const MAX_SELECT = 20;

export const menuNameSchema = z.string().trim().min(1, "is required").max(100);

export const basePriceSchema = z.int("must be a whole number of minor units").min(0).max(MAX_PRICE);

// A modifier may make an item cheaper, so the delta can be negative.
export const priceDeltaSchema = z
  .int("must be a whole number of minor units")
  .min(-MAX_PRICE)
  .max(MAX_PRICE);

const itemFields = {
  name: menuNameSchema,
  category: menuNameSchema,
  basePrice: basePriceSchema,
};

// Create schemas fill in defaults. Update schemas must not: a default would silently overwrite
// a stored value that the request did not mention.
export const createItemSchema = z.object({ ...itemFields, available: z.boolean().default(true) });
export const updateItemSchema = z.object({ ...itemFields, available: z.boolean() }).partial();

export const availabilitySchema = z.object({ available: z.boolean() });

export const aliasSchema = z.object({ alias: menuNameSchema });

export const groupFields = {
  name: menuNameSchema,
  required: z.boolean(),
  minSelect: z.int().min(0).max(MAX_SELECT),
  maxSelect: z.int().min(1).max(MAX_SELECT),
};

export function hasValidSelectRange(group: { minSelect?: number; maxSelect?: number }): boolean {
  if (group.minSelect === undefined || group.maxSelect === undefined) return true;
  return group.minSelect <= group.maxSelect;
}

export const SELECT_RANGE_MESSAGE = "minSelect: must not exceed maxSelect";

// A new object each time: Zod modifies the options object passed to refine().
export const selectRangeError = () => ({ message: "must not exceed maxSelect", path: ["minSelect"] });

export const createGroupSchema = z
  .object({
    ...groupFields,
    required: groupFields.required.default(false),
    minSelect: groupFields.minSelect.default(0),
    maxSelect: groupFields.maxSelect.default(1),
  })
  .refine(hasValidSelectRange, selectRangeError());

// When only one of minSelect/maxSelect is sent, the API must re-check against the stored group.
export const updateGroupSchema = z
  .object(groupFields)
  .partial()
  .refine(hasValidSelectRange, selectRangeError());

// Other ways to say a modifier ("boro", "বড়" for Large). Sent as the whole list on update.
export const modifierAliasesSchema = z.array(menuNameSchema).max(10);

export const modifierFields = { name: menuNameSchema, priceDelta: priceDeltaSchema, aliases: modifierAliasesSchema };

export const createModifierSchema = z.object({
  ...modifierFields,
  priceDelta: priceDeltaSchema.default(0),
  available: z.boolean().default(true),
  aliases: modifierAliasesSchema.default([]),
});

export const updateModifierSchema = z
  .object({ ...modifierFields, available: z.boolean() })
  .partial();

export type CreateItemInput = z.input<typeof createItemSchema>;
export type UpdateItemInput = z.input<typeof updateItemSchema>;
export type CreateGroupInput = z.input<typeof createGroupSchema>;
export type UpdateGroupInput = z.input<typeof updateGroupSchema>;
export type CreateModifierInput = z.input<typeof createModifierSchema>;
export type UpdateModifierInput = z.input<typeof updateModifierSchema>;

// Response of GET /api/menu: the full menu tree.
export type MenuModifierResponse = {
  id: string;
  name: string;
  priceDelta: number;
  available: boolean;
  aliases: string[];
};

export type MenuGroupResponse = {
  id: string;
  name: string;
  required: boolean;
  minSelect: number;
  maxSelect: number;
  modifiers: MenuModifierResponse[];
};

export type MenuItemResponse = {
  id: string;
  name: string;
  category: string;
  basePrice: number;
  available: boolean;
  aliases: { id: string; alias: string }[];
  modifierGroups: MenuGroupResponse[];
};

export type MenuResponse = { items: MenuItemResponse[] };
