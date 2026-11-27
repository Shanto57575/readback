import type { FindingResponse } from "@readback/shared";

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
