import type { FindingResponse } from "@readback/shared";
import { ReviewButtons } from "@/components/findings/ReviewButtons";
import { SeverityBadge } from "@/components/findings/SeverityBadge";
import { findingLabel, findingMessage } from "@/lib/findings";

// Every finding with the exact values the verifier compared, so a reviewer sees why it fired.
export function CallFindings({ findings, currency }: { findings: FindingResponse[]; currency: string }) {
  if (findings.length === 0) {
    return <p className="text-sm text-muted-foreground">No findings: every check passed.</p>;
  }
  return (
    <ul className="divide-y rounded-lg border" aria-label="Call findings">
      {findings.map((finding) => (
        <li key={finding.id} className="grid gap-2 p-3">
          <div className="flex flex-wrap items-center gap-3">
            <SeverityBadge severity={finding.severity} />
            <p className="flex-1 font-medium">{findingLabel(finding.code)}</p>
            <ReviewButtons finding={finding} />
          </div>
          <p className="text-sm">{findingMessage(finding, currency)}</p>
          <Evidence evidence={finding.evidence} />
        </li>
      ))}
    </ul>
  );
}

function Evidence({ evidence }: { evidence: Record<string, unknown> }) {
  const entries = Object.entries(evidence);
  if (entries.length === 0) return null;
  return (
    <dl className="grid grid-cols-[max-content_1fr] gap-x-4 gap-y-0.5 rounded-md bg-muted/50 p-2 font-mono text-xs">
      {entries.map(([key, value]) => (
        <div key={key} className="contents">
          <dt className="text-muted-foreground">{key}</dt>
          <dd className="break-all">{typeof value === "string" ? value : JSON.stringify(value)}</dd>
        </div>
      ))}
    </dl>
  );
}
