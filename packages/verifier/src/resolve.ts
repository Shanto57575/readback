import { MAX_QTY_PER_LINE, dedupeFindings, makeFinding } from "./findings.js";
import { ACCEPT, matchItem, type ItemMatch } from "./match.js";
import { resolveModifiers } from "./modifiers.js";
import { moveModifierOutOfName } from "./split-name.js";
import type { ExtractedLine, ExtractedOrder, Finding, Menu, ResolvedLine } from "./types.js";

export type ResolveResult = { lines: ResolvedLine[]; findings: Finding[] };

// Lines with the same item and the same modifiers are the same line.
export function lineKey(line: Pick<ResolvedLine, "menuItemId" | "modifierIds">): string {
  return `${line.menuItemId}|${[...line.modifierIds].sort().join(",")}`;
}

// Matches every line against the menu, prices it, merges duplicates and checks the stated total.
// Unknown items are left out of `lines`; every other problem is a finding and the line is kept.
export function resolveOrder(order: ExtractedOrder, menu: Menu): ResolveResult {
  const findings: Finding[] = [];
  const lines: ResolvedLine[] = [];

  for (const line of order.lines) {
    const resolved = resolveLine(line, menu, findings);
    if (resolved) lines.push(resolved);
  }

  const merged = mergeLines(lines);
  findings.push(...merged.filter((line) => !isQuantityInRange(line.quantity)).map(qtyFinding));

  const computedTotal = merged.reduce((sum, line) => sum + line.lineTotal, 0);
  if (order.statedTotal !== undefined && order.statedTotal !== computedTotal) {
    findings.push(
      makeFinding(
        "PRICE_MISMATCH",
        `Stated total ${order.statedTotal} does not match computed total ${computedTotal}`,
        { statedTotal: order.statedTotal, computedTotal },
      ),
    );
  }

  // A single line of 50 is flagged before and after merging with the same evidence: keep one.
  return { lines: merged, findings: dedupeFindings(findings) };
}

function resolveLine(spoken: ExtractedLine, menu: Menu, findings: Finding[]): ResolvedLine | null {
  const line = moveModifierOutOfName(spoken, menu);
  const match = matchItem(line.name, menu);
  if (!match) {
    findings.push(
      makeFinding("UNKNOWN_ITEM", `"${line.name}" is not on the menu`, { name: line.name }),
    );
    return null;
  }

  const { item } = match;
  if (match.via === "fuzzy" && match.confidence < ACCEPT) findings.push(lowConfidence(line, match));
  if (!item.available) {
    findings.push(
      makeFinding("UNAVAILABLE_ITEM", `${item.name} is not available`, {
        name: line.name,
        item: item.name,
        menuItemId: item.id,
      }),
    );
  }
  if (!isQuantityInRange(line.quantity)) findings.push(qtyFinding({ name: item.name, quantity: line.quantity }));

  const modifiers = resolveModifiers(line.modifiers, item);
  findings.push(...modifiers.findings);

  const unitPrice = item.basePrice + modifiers.priceDelta;
  return {
    menuItemId: item.id,
    name: item.name,
    quantity: line.quantity,
    modifierIds: modifiers.modifierIds,
    unitPrice,
    lineTotal: unitPrice * pricedQuantity(line.quantity),
    matchConfidence: match.confidence,
  };
}

// Sums quantities and totals of lines with the same key, keeping the first line's position and
// the lowest match confidence.
function mergeLines(lines: ResolvedLine[]): ResolvedLine[] {
  const byKey = new Map<string, ResolvedLine>();
  for (const line of lines) {
    const key = lineKey(line);
    const existing = byKey.get(key);
    if (!existing) {
      byKey.set(key, { ...line });
      continue;
    }
    existing.quantity += line.quantity;
    existing.lineTotal += line.lineTotal;
    existing.matchConfidence = Math.min(existing.matchConfidence, line.matchConfidence);
  }
  return [...byKey.values()];
}

function isQuantityInRange(quantity: number): boolean {
  return Number.isInteger(quantity) && quantity >= 1 && quantity <= MAX_QTY_PER_LINE;
}

// A quantity of 1.5 or -1 is meaningless, so it adds nothing to the total (and keeps money
// an integer). A quantity of 50 is still charged: it is flagged, but it is a real amount.
function pricedQuantity(quantity: number): number {
  return Number.isInteger(quantity) && quantity > 0 ? quantity : 0;
}

function qtyFinding(line: { name: string; quantity: number }): Finding {
  return makeFinding(
    "QTY_OUT_OF_RANGE",
    `Quantity ${line.quantity} of ${line.name} is outside 1-${MAX_QTY_PER_LINE}`,
    { item: line.name, quantity: line.quantity, max: MAX_QTY_PER_LINE },
  );
}

function lowConfidence(line: ExtractedLine, match: ItemMatch): Finding {
  return makeFinding(
    "LOW_MATCH_CONFIDENCE",
    `"${line.name}" was matched to ${match.item.name} with low confidence`,
    { kind: "item", input: line.name, matched: match.item.name, confidence: match.confidence },
  );
}
