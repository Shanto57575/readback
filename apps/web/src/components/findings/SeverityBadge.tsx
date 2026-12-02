import type { FindingResponse } from "@readback/shared";
import { Badge } from "@/components/ui/badge";
import { SEVERITY_VARIANT } from "@/lib/findings";
import { cn } from "@/lib/utils";

const DOT: Record<FindingResponse["severity"], string> = { high: "bg-high", medium: "bg-medium", low: "bg-low" };

// The text stays the plain word ("high"); CSS capitalises it.
export function SeverityBadge({ severity }: { severity: FindingResponse["severity"] }) {
  return (
    <Badge variant={SEVERITY_VARIANT[severity]} className="gap-1.5 capitalize">
      <span className={cn("size-1.5 rounded-full", DOT[severity])} aria-hidden="true" />
      {severity}
    </Badge>
  );
}
