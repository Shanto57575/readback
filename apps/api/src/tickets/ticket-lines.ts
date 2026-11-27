import type { ExtractedLine } from "@readback/verifier";
import { z } from "zod";

// What a KitchenTicket stores per line: the verifier's ResolvedLine plus the modifier names,
// so the kitchen can read it and the "sent" snapshot can be rebuilt exactly.
export const ticketLineSchema = z.object({
  menuItemId: z.string(),
  name: z.string(),
  quantity: z.number(),
  modifierIds: z.array(z.string()),
  modifierNames: z.array(z.string()),
  unitPrice: z.int(),
  lineTotal: z.int(),
  matchConfidence: z.number(),
});

export type TicketLine = z.infer<typeof ticketLineSchema>;

export function parseTicketLines(items: unknown): TicketLine[] {
  return z.array(ticketLineSchema).parse(items);
}

// The ticket as an extracted order: menu names, so they re-match exactly.
export function ticketToExtractedLines(lines: TicketLine[]): ExtractedLine[] {
  return lines.map(({ name, quantity, modifierNames }) => ({ name, quantity, modifiers: modifierNames }));
}
