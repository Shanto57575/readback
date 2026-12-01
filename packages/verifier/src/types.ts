// Shared types for the verifier. See docs/01-architecture.md, section 5.
// Money is always an integer in minor units (1250 = 12.50).

// ---- The menu, as the verifier sees it (plain data, no database types) ----

export type MenuModifier = {
  id: string;
  name: string;
  priceDelta: number;
  available: boolean;
  aliases: string[]; // other ways to say it, e.g. "boro" for Large
};

export type MenuModifierGroup = {
  id: string;
  name: string;
  required: boolean;
  minSelect: number;
  maxSelect: number;
  modifiers: MenuModifier[];
};

export type MenuItem = {
  id: string;
  name: string;
  category: string;
  basePrice: number;
  available: boolean;
  aliases: string[];
  modifierGroups: MenuModifierGroup[];
};

export type Menu = { items: MenuItem[] };

// ---- Orders ----

// One line as extracted from a transcript or a tool call, before matching.
export type ExtractedLine = { name: string; quantity: number; modifiers: string[]; note?: string };
export type ExtractedOrder = { lines: ExtractedLine[]; statedTotal?: number };

// One line after it was matched against the menu and priced.
export type ResolvedLine = {
  menuItemId: string;
  name: string;
  quantity: number;
  modifierIds: string[];
  unitPrice: number;
  lineTotal: number;
  matchConfidence: number;
};

// ---- Findings ----

export type FindingCode =
  | "UNKNOWN_ITEM"
  | "UNAVAILABLE_ITEM"
  | "INVALID_MODIFIER"
  | "MISSING_REQUIRED_MODIFIER"
  | "QTY_OUT_OF_RANGE"
  | "PRICE_MISMATCH"
  | "NO_READBACK"
  | "CONFIRMED_DIFFERS_FROM_REQUESTED"
  | "SENT_DIFFERS_FROM_CONFIRMED"
  | "TICKET_MISSING"
  | "LOW_MATCH_CONFIDENCE";

export type Severity = "high" | "medium" | "low";

export type Finding = {
  code: FindingCode;
  severity: Severity;
  message: string;
  evidence: Record<string, unknown>;
};
