import { makeFinding } from "./findings.js";
import { lineKey } from "./resolve.js";
import type { Finding, FindingCode, ResolvedLine } from "./types.js";

export type SnapshotLabel = "requested" | "confirmed" | "sent";

// The only two comparisons that make sense, in the order the call happens.
export type ComparePair = ["requested", "confirmed"] | ["confirmed", "sent"];

export type LineChange = "added" | "removed" | "quantity_changed";

// Compares two resolved orders line by line (key = item + sorted modifiers) and reports every
// line whose quantity differs. A line missing on one side counts as quantity 0.
export function compareOrders(a: ResolvedLine[], b: ResolvedLine[], labels: ComparePair): Finding[] {
  const [labelA, labelB] = labels;
  const code = codeFor(labels);
  const linesA = quantitiesByKey(a);
  const linesB = quantitiesByKey(b);
  const keys = new Set([...linesA.keys(), ...linesB.keys()]);

  const findings: Finding[] = [];
  for (const key of keys) {
    const quantityA = linesA.get(key)?.quantity ?? 0;
    const quantityB = linesB.get(key)?.quantity ?? 0;
    if (quantityA === quantityB) continue;

    const name = linesA.get(key)?.name ?? linesB.get(key)?.name ?? key;
    const change = changeOf(quantityA, quantityB);
    findings.push(
      makeFinding(code, `${name}: ${labelA} ${quantityA}, ${labelB} ${quantityB}`, {
        key,
        name,
        change,
        [labelA]: quantityA,
        [labelB]: quantityB,
      }),
    );
  }
  return findings;
}

function codeFor(labels: ComparePair): FindingCode {
  return labels[0] === "requested" ? "CONFIRMED_DIFFERS_FROM_REQUESTED" : "SENT_DIFFERS_FROM_CONFIRMED";
}

function changeOf(quantityA: number, quantityB: number): LineChange {
  if (quantityA === 0) return "added";
  if (quantityB === 0) return "removed";
  return "quantity_changed";
}

// resolveOrder already merges lines, but summing here keeps compareOrders correct on its own.
function quantitiesByKey(lines: ResolvedLine[]): Map<string, { name: string; quantity: number }> {
  const byKey = new Map<string, { name: string; quantity: number }>();
  for (const line of lines) {
    const key = lineKey(line);
    const quantity = (byKey.get(key)?.quantity ?? 0) + line.quantity;
    byKey.set(key, { name: line.name, quantity });
  }
  return byKey;
}
