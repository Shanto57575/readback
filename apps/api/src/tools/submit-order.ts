import { submitOrderArgsSchema } from "@readback/shared";
import { resolveOrder, type Menu, type ResolvedLine } from "@readback/verifier";
import type { PrismaClient } from "../db.js";
import { Prisma } from "../generated/prisma/client.js";
import { loadVerifierMenu } from "../menu/verifier-menu.js";
import type { TicketLine } from "../tickets/ticket-lines.js";
import { correctionMessage, submittedMessage } from "./agent-messages.js";

export type ToolResult = { toolCallId: string; result: string } | { toolCallId: string; error: string };

export type SubmitOrderInput = {
  restaurantId: string;
  currency: string;
  providerCallId: string;
  toolCallId: string;
  rawArguments: unknown; // an object, or a JSON string (Vapi docs show objects)
};

// Validates the order against the menu during the call. With any high or medium finding, no
// ticket is created and the agent gets a correction to act on. Otherwise the call's ticket is
// created, or replaced while the kitchen has not started it (the customer changed the order:
// one call, one ticket). The same tool call again returns the same ticket
// (idempotencyKey = call id + tool call id).
export async function submitOrder(prisma: PrismaClient, input: SubmitOrderInput): Promise<ToolResult> {
  const { restaurantId, currency, providerCallId, toolCallId } = input;
  const idempotencyKey = `${providerCallId}:${toolCallId}`;
  const existing = await findAnsweredTicket(prisma, restaurantId, providerCallId, idempotencyKey);
  if (existing) return { toolCallId, result: submittedMessage(existing.total, currency, existing.id) };

  const args = submitOrderArgsSchema.safeParse(parseArguments(input.rawArguments));
  if (!args.success) {
    return { toolCallId, error: "Invalid order format. Send lines with name, quantity and modifiers." };
  }
  if (args.data.lines.length === 0) return { toolCallId, result: "Not submitted. The order is empty." };

  const menu = await loadVerifierMenu(prisma, restaurantId);
  const { lines, findings } = resolveOrder(args.data, menu);
  const blocking = findings.filter((finding) => finding.severity !== "low");
  if (blocking.length > 0) return { toolCallId, result: correctionMessage(blocking, menu, currency) };

  const ticket = await saveTicket(prisma, {
    restaurantId,
    providerCallId,
    idempotencyKey,
    lines: withModifierNames(lines, menu),
  });
  return { toolCallId, result: submittedMessage(ticket.total, currency, ticket.id, ticket.replaced) };
}

export function parseArguments(raw: unknown): unknown {
  if (typeof raw !== "string") return raw;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

// The ticket that already answered this tool call, even if a later call replaced its order since.
const findAnsweredTicket = (prisma: PrismaClient, restaurantId: string, providerCallId: string, idempotencyKey: string) =>
  prisma.kitchenTicket.findFirst({
    where: { restaurantId, providerCallId, idempotencyKeys: { has: idempotencyKey } },
    select: { id: true, total: true },
  });

type NewTicket = { restaurantId: string; providerCallId: string; idempotencyKey: string; lines: TicketLine[] };

async function saveTicket(prisma: PrismaClient, ticket: NewTicket) {
  const { restaurantId, providerCallId, idempotencyKey, lines } = ticket;
  const total = lines.reduce((sum, line) => sum + line.lineTotal, 0);

  // A ticket the kitchen already started is left alone; the new order gets its own ticket.
  const open = await prisma.kitchenTicket.findFirst({
    where: { restaurantId, providerCallId, status: "new" },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    select: { id: true },
  });
  if (open) {
    // `status: "new"` again: if the kitchen started it in between, nothing changes and the new
    // order gets its own ticket below.
    const { count } = await prisma.kitchenTicket.updateMany({
      where: { id: open.id, status: "new" },
      data: { idempotencyKey, idempotencyKeys: { push: idempotencyKey }, items: lines, total },
    });
    if (count === 1) return { id: open.id, total, replaced: true };
  }

  const call = await prisma.call.findUnique({
    where: { restaurantId_providerCallId: { restaurantId, providerCallId } },
    select: { id: true },
  });
  try {
    const created = await prisma.kitchenTicket.create({
      data: { restaurantId, providerCallId, idempotencyKey, idempotencyKeys: [idempotencyKey], callId: call?.id, items: lines, total },
      select: { id: true, total: true },
    });
    return { ...created, replaced: false };
  } catch (err) {
    // The same tool call arrived twice at the same moment: the first one won.
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
      const winner = await findAnsweredTicket(prisma, restaurantId, providerCallId, idempotencyKey);
      if (winner) return { ...winner, replaced: false };
    }
    throw err;
  }
}

export function withModifierNames(lines: ResolvedLine[], menu: Menu): TicketLine[] {
  const names = new Map(
    menu.items.flatMap((item) =>
      item.modifierGroups.flatMap((group) => group.modifiers.map((m) => [m.id, m.name] as const)),
    ),
  );
  return lines.map((line) => ({ ...line, modifierNames: line.modifierIds.map((id) => names.get(id) ?? id) }));
}
