import type { FindingResponse } from "@readback/shared";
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
        <Badge variant={finding.reviewStatus === "confirmed_error" ? "destructive" : "secondary"}>
          {REVIEW_LABELS[finding.reviewStatus]}
        </Badge>
        <Button variant="ghost" size="xs" disabled={review.isPending} onClick={() => set("open")}>
          Reopen
        </Button>
      </div>
    );
  }

  return (
    <div className="flex gap-2">
      <Button size="xs" variant="destructive" disabled={review.isPending} onClick={() => set("confirmed_error")}>
        Real error
      </Button>
      <Button size="xs" variant="outline" disabled={review.isPending} onClick={() => set("false_positive")}>
        False positive
      </Button>
    </div>
  );
}
