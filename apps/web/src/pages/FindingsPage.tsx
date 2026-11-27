import type { FindingResponse } from "@readback/shared";
import { useCallback, useState } from "react";
import { Link } from "react-router";
import { useMe } from "@/api/auth";
import { useFindings, useReviewFinding, type FindingFilters } from "@/api/findings";
import { flattenPages } from "@/api/query";
import { DateRangeFields, FilterBar, FilterField, type DateInputs } from "@/components/filters/FilterBar";
import { ReviewButtons } from "@/components/findings/ReviewButtons";
import { SeverityBadge } from "@/components/findings/SeverityBadge";
import { EmptyState, ErrorState, LoadingState, PageHeader } from "@/components/PageState";
import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/native-select";
import { FINDING_CODES, findingLabel, findingMessage } from "@/lib/findings";
import { dateInputToIso, formatDateTime } from "@/lib/format";
import { useReviewShortcuts } from "@/lib/useReviewShortcuts";
import { cn } from "@/lib/utils";

// The home page: open problems first. Each row says what went wrong, links to the call, and can
// be reviewed in place (or with j/k/e/f).
export function FindingsPage() {
  const [severity, setSeverity] = useState("");
  const [code, setCode] = useState("");
  const [dates, setDates] = useState<DateInputs>({ from: "", to: "" });
  const filters: FindingFilters = {
    status: "open",
    severity: (severity || undefined) as FindingFilters["severity"],
    code: code || undefined,
    from: dateInputToIso(dates.from, "start"),
    to: dateInputToIso(dates.to, "end"),
  };
  const findings = useFindings(filters);
  const items = flattenPages(findings.data?.pages);

  return (
    <div className="max-w-5xl">
      <PageHeader title="Findings" description="Open problems from recent calls, newest first. Keys: j / k to move, e real error, f false positive." />
      <FilterBar>
        <FilterField label="Severity">
          <NativeSelect value={severity} onChange={(e) => setSeverity(e.target.value)}>
            <option value="">Any</option>
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
          </NativeSelect>
        </FilterField>
        <FilterField label="Problem">
          <NativeSelect value={code} onChange={(e) => setCode(e.target.value)}>
            <option value="">Any</option>
            {FINDING_CODES.map((c) => (
              <option key={c} value={c}>
                {findingLabel(c)}
              </option>
            ))}
          </NativeSelect>
        </FilterField>
        <DateRangeFields value={dates} onChange={setDates} />
      </FilterBar>

      {findings.isPending ? (
        <LoadingState />
      ) : findings.isError ? (
        <ErrorState error={findings.error} onRetry={() => void findings.refetch()} />
      ) : items.length === 0 ? (
        <EmptyState title="No open findings">Every recent order matched. New calls show up here.</EmptyState>
      ) : (
        <FindingList items={items} />
      )}

      {findings.hasNextPage && (
        <Button className="mt-4" variant="outline" disabled={findings.isFetchingNextPage} onClick={() => void findings.fetchNextPage()}>
          Load more
        </Button>
      )}
    </div>
  );
}

function FindingList({ items }: { items: FindingResponse[] }) {
  const currency = useMe().data?.restaurant.currency ?? "BDT";
  const review = useReviewFinding();
  const mark = useCallback(
    (reviewStatus: FindingResponse["reviewStatus"]) => (index: number) => {
      const finding = items[index];
      if (finding) review.mutate({ id: finding.id, reviewStatus });
    },
    [items, review],
  );
  const { selected, setSelected } = useReviewShortcuts(items.length, {
    onRealError: mark("confirmed_error"),
    onFalsePositive: mark("false_positive"),
  });

  return (
    <ul className="divide-y rounded-lg border" aria-label="Open findings">
      {items.map((finding, index) => (
        <li
          key={finding.id}
          aria-current={index === selected ? "true" : undefined}
          onClick={() => setSelected(index)}
          className={cn("flex flex-wrap items-center gap-x-4 gap-y-2 p-3", index === selected && "bg-muted/60")}
        >
          <SeverityBadge severity={finding.severity} />
          <div className="min-w-0 flex-1">
            <p className="font-medium">{findingLabel(finding.code)}</p>
            <p className="truncate text-sm text-muted-foreground">{findingMessage(finding, currency)}</p>
          </div>
          <Link to={`/calls/${finding.call.id}`} className="text-sm text-muted-foreground underline-offset-4 hover:underline">
            {formatDateTime(finding.call.startedAt ?? finding.call.createdAt)}
          </Link>
          <ReviewButtons finding={finding} />
        </li>
      ))}
    </ul>
  );
}
