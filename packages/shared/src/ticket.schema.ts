import { z } from "zod";
import { pageQuerySchema } from "./pagination.schema.js";

export const ticketStatusSchema = z.enum(["new", "preparing", "ready", "done"]);

export const ticketsQuerySchema = pageQuerySchema.extend({ status: ticketStatusSchema.optional() });

// PATCH /api/tickets/:id: the (mock) kitchen moves a ticket along.
export const updateTicketSchema = z.object({ status: ticketStatusSchema });

export type TicketStatus = z.infer<typeof ticketStatusSchema>;

export type TicketLineResponse = {
  menuItemId: string;
  name: string;
  quantity: number;
  modifierIds: string[];
  modifierNames: string[];
  unitPrice: number;
  lineTotal: number;
  matchConfidence: number;
};

export type TicketResponse = {
  id: string;
  callId: string | null;
  providerCallId: string;
  items: TicketLineResponse[];
  total: number; // minor units
  status: TicketStatus;
  createdAt: string;
};
