import type { FindingResponse } from "@readback/shared";
import { formatMoney } from "./format";

// Finding codes in plain words, for people who never read the verifier docs.
export const FINDING_LABELS: Record<string, string> = {
  UNKNOWN_ITEM: "Item not on the menu",
  UNAVAILABLE_ITEM: "Unavailable item ordered",
  INVALID_MODIFIER: "Option not allowed for the item",
  MISSING_REQUIRED_MODIFIER: "Required choice missing",
  QTY_OUT_OF_RANGE: "Quantity out of range",
  PRICE_MISMATCH: "Stated total is wrong",
  NO_READBACK: "Order sent without a read-back",
  CONFIRMED_DIFFERS_FROM_REQUESTED: "Read-back differs from the request",
  SENT_DIFFERS_FROM_CONFIRMED: "Kitchen got a different order",
  TICKET_MISSING: "Confirmed order never reached the kitchen",
  LOW_MATCH_CONFIDENCE: "Unsure match, needs a look",
};

export const FINDING_CODES = Object.keys(FINDING_LABELS);

export function findingLabel(code: string): string {
  return FINDING_LABELS[code] ?? code;
}

// The verifier's messages are plain text without a currency; money in them is in minor units.
// For the one code where that shows, the dashboard writes its own sentence.
export function findingMessage(finding: FindingResponse, currency: string): string {
  const { statedTotal, computedTotal } = finding.evidence;
  if (finding.code === "PRICE_MISMATCH" && typeof statedTotal === "number" && typeof computedTotal === "number") {
    return `The agent said ${formatMoney(statedTotal, currency)}, but the order adds up to ${formatMoney(computedTotal, currency)}`;
  }
  return finding.message;
}

export const SEVERITY_VARIANT = {
  high: "destructive",
  medium: "warning",
  low: "info",
} as const satisfies Record<FindingResponse["severity"], string>;

export const REVIEW_LABELS: Record<FindingResponse["reviewStatus"], string> = {
  open: "Open",
  confirmed_error: "Real error",
  false_positive: "False positive",
};
