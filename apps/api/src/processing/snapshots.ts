import { extractedOrderSchema } from "@readback/shared";
import type { ExtractedOrder } from "@readback/verifier";
import type { Logger } from "pino";
import { ticketToExtractedLines, type TicketLine } from "../tickets/ticket-lines.js";
import type { NormalizedCall } from "../vapi/types.js";
import { majorToMinor } from "./money.js";

export type SnapshotKind = "requested" | "confirmed" | "sent";
type Source = "analysis" | "structured_output" | "tool_call";
export type Snapshot = { order: ExtractedOrder; source: Source };
export type Snapshots = Partial<Record<SnapshotKind, Snapshot>>;

// What the tools saved during the call: the latest check_order quote and the kitchen ticket.
export type ToolOrders = { quote: TicketLine[] | null; ticket: TicketLine[] | null };

// The three versions of the order:
// - requested: structured data `requestedOrder` (what the customer asked for)
// - confirmed: the latest check_order quote, which is exactly what the agent read back. Without
//   one, structured data `confirmedOrder`. Either way the stated total is `confirmedTotal` (major
//   units, as the agent said it), so a misread total still shows up.
// - sent: the kitchen ticket the tool created, if any
// Extraction is LLM output and can be malformed: a bad one counts as missing and is logged,
// because retrying would not change it.
export function buildSnapshots(event: NormalizedCall, currency: string, tools: ToolOrders, logger: Logger): Snapshots {
  const data = event.structuredData ?? {};
  const source = event.structuredDataSource ?? "analysis";
  const snapshots: Snapshots = {};

  const requested = parseOrder(data.requestedOrder, "requestedOrder", event, logger);
  if (requested) snapshots.requested = { order: requested, source };

  const statedTotal = typeof data.confirmedTotal === "number" ? majorToMinor(data.confirmedTotal, currency) : null;
  const withTotal = (order: ExtractedOrder) => (statedTotal === null ? order : { ...order, statedTotal });
  const extracted = parseOrder(data.confirmedOrder, "confirmedOrder", event, logger);
  if (tools.quote) {
    snapshots.confirmed = { order: withTotal({ lines: ticketToExtractedLines(tools.quote) }), source: "tool_call" };
  } else if (extracted) {
    snapshots.confirmed = { order: withTotal(extracted), source };
  }

  if (tools.ticket) snapshots.sent = { order: { lines: ticketToExtractedLines(tools.ticket) }, source: "tool_call" };
  return snapshots;
}

function parseOrder(value: unknown, field: string, event: NormalizedCall, logger: Logger) {
  if (value === undefined || value === null) return null;
  const parsed = extractedOrderSchema.safeParse(value);
  // Vapi's structured-data schema cannot express null, so the extraction prompt asks for an empty
  // list when there was no order (or no read-back). An order with no lines counts as missing.
  if (parsed.success) return parsed.data.lines.length > 0 ? parsed.data : null;
  logger.warn({ providerCallId: event.providerCallId, field }, "ignoring malformed extracted order");
  return null;
}
