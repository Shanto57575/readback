import { z } from "zod";

// An order as extracted from a call or sent by the submit_order tool, before menu matching.
// Same shape as ExtractedOrder in @readback/verifier. Quantities are not range-checked here on
// purpose: the verifier reports 0 or 50 as QTY_OUT_OF_RANGE instead of the order vanishing.

export const extractedLineSchema = z.object({
  name: z.string().trim().min(1).max(200),
  quantity: z.number(),
  modifiers: z.array(z.string().trim().min(1).max(200)).max(20).default([]),
  note: z.string().max(500).optional(),
});

export const extractedOrderSchema = z.object({
  lines: z.array(extractedLineSchema).max(100),
  statedTotal: z.int().min(0).optional(), // minor units
});

export type ExtractedLineInput = z.input<typeof extractedLineSchema>;
export type ExtractedOrderInput = z.input<typeof extractedOrderSchema>;

// Arguments of the submit_order tool the voice agent calls before the order goes to the kitchen.
export const submitOrderArgsSchema = extractedOrderSchema.extend({
  customerName: z.string().trim().min(1).max(100).optional(),
});

export type SubmitOrderArgs = z.input<typeof submitOrderArgsSchema>;
