import type { Finding, FindingCode, Severity } from "./types.js";

// Quantities above this on one line are flagged as QTY_OUT_OF_RANGE.
export const MAX_QTY_PER_LINE = 20;

// The one place where each finding code gets its severity (architecture doc, section 5).
export const SEVERITY_BY_CODE: Record<FindingCode, Severity> = {
  UNKNOWN_ITEM: "high",
  UNAVAILABLE_ITEM: "high",
  INVALID_MODIFIER: "medium",
  MISSING_REQUIRED_MODIFIER: "medium",
  QTY_OUT_OF_RANGE: "medium",
  PRICE_MISMATCH: "high",
  NO_READBACK: "medium",
  CONFIRMED_DIFFERS_FROM_REQUESTED: "high",
  SENT_DIFFERS_FROM_CONFIRMED: "high",
  TICKET_MISSING: "high",
  LOW_MATCH_CONFIDENCE: "low",
};

export function makeFinding(
  code: FindingCode,
  message: string,
  evidence: Record<string, unknown>,
): Finding {
  return { code, severity: SEVERITY_BY_CODE[code], message, evidence };
}

// Two findings are the same if they have the same code and the same evidence.
export function findingKey(finding: Finding): string {
  return `${finding.code}:${JSON.stringify(finding.evidence)}`;
}

// Keeps the first of each identical finding, in the original order.
export function dedupeFindings(findings: Finding[]): Finding[] {
  const seen = new Set<string>();
  return findings.filter((finding) => {
    const key = findingKey(finding);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

const SEVERITY_RANK: Record<Severity, number> = { high: 0, medium: 1, low: 2 };

// High first, then medium, then low. Array sort is stable, so equal severities keep their order.
export function sortBySeverity(findings: Finding[]): Finding[] {
  return [...findings].sort((a, b) => SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity]);
}
