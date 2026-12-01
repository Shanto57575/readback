import { submitOrderArgsSchema } from "@readback/shared";
import { resolveOrder } from "@readback/verifier";
import type { PrismaClient } from "../db.js";
import { loadVerifierMenu } from "../menu/verifier-menu.js";
import { correctionMessage, quoteMessage } from "./agent-messages.js";
import { parseArguments, withModifierNames, type ToolResult } from "./submit-order.js";

export type CheckOrderInput = {
  restaurantId: string;
  currency: string;
  providerCallId: string;
  toolCallId: string;
  rawArguments: unknown;
};

// The agent's price calculator: it validates the order against the menu like submit_order, but
// creates no ticket, and answers with the order in menu names and the exact total. The agent
// reads that back instead of adding prices itself (on live calls it got the total wrong 4 of 4
// times). A valid quote is saved: the latest one is the call's "confirmed" order. Calling it again
// with the same tool call id changes nothing.
export async function checkOrder(prisma: PrismaClient, input: CheckOrderInput): Promise<ToolResult> {
  const { restaurantId, currency, toolCallId } = input;
  const args = submitOrderArgsSchema.safeParse(parseArguments(input.rawArguments));
  if (!args.success) {
    return { toolCallId, error: "Invalid order format. Send lines with name, quantity and modifiers." };
  }
  if (args.data.lines.length === 0) return { toolCallId, result: "Not valid yet. The order is empty." };

  const menu = await loadVerifierMenu(prisma, restaurantId);
  const { lines, findings } = resolveOrder(args.data, menu);
  const blocking = findings.filter((finding) => finding.severity !== "low");
  if (blocking.length > 0) return { toolCallId, result: correctionMessage(blocking, menu, currency, "Not valid yet.") };

  const named = withModifierNames(lines, menu);
  const total = named.reduce((sum, line) => sum + line.lineTotal, 0);
  await prisma.orderQuote.upsert({
    where: { restaurantId_providerCallId_toolCallId: { restaurantId, providerCallId: input.providerCallId, toolCallId } },
    create: { restaurantId, providerCallId: input.providerCallId, toolCallId, items: named, total },
    update: {},
  });
  return { toolCallId, result: quoteMessage(named, total, currency) };
}
