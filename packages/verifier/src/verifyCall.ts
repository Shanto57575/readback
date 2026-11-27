import { compareOrders, type SnapshotLabel } from "./compare.js";
import { findingKey, makeFinding, sortBySeverity } from "./findings.js";
import { resolveOrder } from "./resolve.js";
import type { ExtractedOrder, Finding, FindingCode, Menu, ResolvedLine } from "./types.js";

export type VerifyCallInput = {
  requested?: ExtractedOrder;
  confirmed?: ExtractedOrder;
  sent?: ExtractedOrder;
  menu: Menu;
  ticketCreated: boolean;
};

const SNAPSHOTS: SnapshotLabel[] = ["requested", "confirmed", "sent"];

// What the customer asks for is not an error by itself: an agent that says "sorry, no pizza"
// did its job. From the requested snapshot we only keep doubts about the match itself, because
// they affect the requested-vs-confirmed comparison. Menu problems count once they are confirmed
// or sent.
const CODES_KEPT_FROM_REQUESTED: FindingCode[] = ["LOW_MATCH_CONFIDENCE"];

type Tagged = { finding: Finding; snapshot?: SnapshotLabel };

// Runs every check for one call and returns the findings, de-duplicated, high severity first.
export function verifyCall(input: VerifyCallInput): Finding[] {
  const tagged: Tagged[] = [];
  const resolved: Partial<Record<SnapshotLabel, ResolvedLine[]>> = {};

  for (const snapshot of SNAPSHOTS) {
    const order = input[snapshot];
    if (!order) continue;
    const result = resolveOrder(order, input.menu);
    resolved[snapshot] = result.lines;
    const kept = result.findings.filter(
      (finding) => snapshot !== "requested" || CODES_KEPT_FROM_REQUESTED.includes(finding.code),
    );
    tagged.push(...kept.map((finding) => ({ finding, snapshot })));
  }

  if (resolved.requested && resolved.confirmed) {
    const differences = compareOrders(resolved.requested, resolved.confirmed, ["requested", "confirmed"]);
    tagged.push(...differences.map((finding) => ({ finding })));
  }
  if (resolved.confirmed && resolved.sent) {
    const differences = compareOrders(resolved.confirmed, resolved.sent, ["confirmed", "sent"]);
    tagged.push(...differences.map((finding) => ({ finding })));
  }

  tagged.push(...ticketFindings(input).map((finding) => ({ finding })));
  return sortBySeverity(mergeDuplicates(tagged));
}

function ticketFindings(input: VerifyCallInput): Finding[] {
  const hasReadback = input.confirmed !== undefined;
  if (input.ticketCreated && !hasReadback) {
    return [
      makeFinding("NO_READBACK", "A ticket was sent without the order being read back", {
        ticketCreated: true,
        confirmed: false,
      }),
    ];
  }
  if (!input.ticketCreated && hasReadback) {
    return [
      makeFinding("TICKET_MISSING", "The order was confirmed but no kitchen ticket was created", {
        ticketCreated: false,
        confirmed: true,
      }),
    ];
  }
  return [];
}

// The same problem in several snapshots (e.g. an unavailable item confirmed and sent) becomes
// one finding whose evidence lists every snapshot it was seen in.
function mergeDuplicates(tagged: Tagged[]): Finding[] {
  const merged = new Map<string, { finding: Finding; snapshots: SnapshotLabel[] }>();
  for (const { finding, snapshot } of tagged) {
    const key = findingKey(finding);
    const entry = merged.get(key) ?? { finding, snapshots: [] };
    if (snapshot && !entry.snapshots.includes(snapshot)) entry.snapshots.push(snapshot);
    merged.set(key, entry);
  }
  return [...merged.values()].map(({ finding, snapshots }) =>
    snapshots.length === 0 ? finding : { ...finding, evidence: { ...finding.evidence, snapshots } },
  );
}
