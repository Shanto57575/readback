import type { FindingResponse } from "@readback/shared";
import { Badge } from "@/components/ui/badge";
import { SEVERITY_VARIANT } from "@/lib/findings";

export function SeverityBadge({ severity }: { severity: FindingResponse["severity"] }) {
  return <Badge variant={SEVERITY_VARIANT[severity]}>{severity}</Badge>;
}
