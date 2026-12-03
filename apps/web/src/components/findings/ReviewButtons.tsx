import type { FindingResponse } from "@readback/shared";
import { Check, RotateCcw, X } from "lucide-react";
import { useReviewFinding } from "@/api/findings";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { REVIEW_LABELS } from "@/lib/findings";

// "Real error" / "False positive" for an open finding; the verdict plus "Reopen" once reviewed.
// These reviews are what the false-positive rate on the stats page is computed from.
export function ReviewButtons({ finding }: { finding: FindingResponse }) {
  const review = useReviewFinding();
  const set = (reviewStatus: FindingResponse["reviewStatus"]) => review.mutate({ id: finding.id, reviewStatus });

  if (finding.reviewStatus !== "open") {
    return (
      <div className="flex items-center gap-2">
        <Badge variant={finding.reviewStatus === "confirmed_error" ? "high" : "secondary"}>{REVIEW_LABELS[finding.reviewStatus]}</Badge>
        <Button variant="ghost" size="xs" disabled={review.isPending} onClick={() => set("open")}>
          <RotateCcw aria-hidden="true" />
          Reopen
        </Button>
      </div>
    );
  }

  return (
    <div className="flex gap-2">
      <Button
        size="sm"
        variant="outline"
        className="border-high/30 text-high hover:bg-high-soft hover:text-high"
        disabled={review.isPending}
        onClick={() => set("confirmed_error")}
      >
        <Check aria-hidden="true" />
        Real error
      </Button>
      <Button size="sm" variant="outline" disabled={review.isPending} onClick={() => set("false_positive")}>
        <X aria-hidden="true" />
        False positive
      </Button>
    </div>
  );
}
