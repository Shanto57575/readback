import type { FindingResponse } from "@readback/shared";
import { CircleCheckBig } from "lucide-react";
import { ReviewButtons } from "@/components/findings/ReviewButtons";
import { SeverityBadge } from "@/components/findings/SeverityBadge";
import { findingLabel, findingMessage } from "@/lib/findings";

// Every finding with the exact values the verifier compared, so a reviewer sees why it fired.
export function CallFindings({ findings, currency }: { findings: FindingResponse[]; currency: string }) {
  if (findings.length === 0) {
    return (
      <p className="flex items-center gap-2 text-sm font-medium text-success">
        <CircleCheckBig className="size-4" aria-hidden="true" />
        No findings: every check passed.
      </p>
    );
  }
  return (
    <ul className="grid gap-4" aria-label="Call findings">
      {findings.map((finding) => (
        <li key={finding.id} className="grid gap-2.5 border-b pb-4 last:border-b-0 last:pb-0">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <p className="font-semibold">{findingLabel(finding.code)}</p>
            <SeverityBadge severity={finding.severity} />
            <div className="ml-auto">
              <ReviewButtons finding={finding} />
            </div>
          </div>
          <p className="text-sm text-foreground/85">{findingMessage(finding, currency)}</p>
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
    <details className="group rounded-lg bg-muted/60 text-xs">
      <summary className="cursor-pointer px-3 py-2 font-semibold text-muted-foreground select-none hover:text-foreground">
        What the check compared
      </summary>
      <dl className="grid grid-cols-[max-content_1fr] gap-x-4 gap-y-1 px-3 pb-3">
        {entries.map(([key, value]) => (
          <div key={key} className="contents">
            <dt className="font-semibold text-muted-foreground">{key}</dt>
            <dd className="font-mono break-all">{typeof value === "string" ? value : JSON.stringify(value)}</dd>
          </div>
        ))}
      </dl>
    </details>
  );
}
