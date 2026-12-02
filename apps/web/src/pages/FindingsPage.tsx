import type { FindingResponse } from "@readback/shared";
import { CircleCheckBig, PhoneCall } from "lucide-react";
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
import { Kbd } from "@/components/ui/kbd";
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
    <div>
      <PageHeader
        title="Findings"
        description="Problems the checks found in recent calls, newest first. Mark each one as a real error or a false positive."
        actions={<ShortcutHint />}
      />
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
        <EmptyState title="No open findings" icon={CircleCheckBig}>
          Every recent order matched what the customer asked for. New calls show up here as they end.
        </EmptyState>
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

function ShortcutHint() {
  return (
    <p className="hidden items-center gap-1.5 text-xs text-muted-foreground lg:flex">
      <Kbd>j</Kbd>
      <Kbd>k</Kbd> move
      <span className="ml-2" />
      <Kbd>e</Kbd> real error
      <span className="ml-2" />
      <Kbd>f</Kbd> false positive
    </p>
  );
}

const ACCENT: Record<FindingResponse["severity"], string> = {
  high: "before:bg-high",
  medium: "before:bg-medium",
  low: "before:bg-low/50",
};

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
    <ul className="grid gap-2" aria-label="Open findings">
      {items.map((finding, index) => (
        <li
          key={finding.id}
          aria-current={index === selected ? "true" : undefined}
          onClick={() => setSelected(index)}
          className={cn(
            "relative flex flex-wrap items-center gap-x-5 gap-y-3 overflow-hidden rounded-xl border bg-card py-3.5 pr-4 pl-5 transition-shadow",
            "before:absolute before:inset-y-0 before:left-0 before:w-1",
            ACCENT[finding.severity],
            index === selected ? "border-primary/40 shadow-[0_0_0_3px_rgb(15_118_110/0.12)]" : "hover:border-input",
          )}
        >
          <div className="grid min-w-0 flex-1 basis-72 gap-1">
            <div className="flex flex-wrap items-center gap-2">
              <p className="font-semibold">{findingLabel(finding.code)}</p>
              <SeverityBadge severity={finding.severity} />
            </div>
            <p className="text-sm text-muted-foreground">{findingMessage(finding, currency)}</p>
          </div>
          <Link
            to={`/calls/${finding.call.id}`}
            className="inline-flex items-center gap-1.5 rounded-md text-sm font-medium text-primary underline-offset-4 hover:underline"
          >
            <PhoneCall className="size-3.5" aria-hidden="true" />
            <span className="tabular">{formatDateTime(finding.call.startedAt ?? finding.call.createdAt)}</span>
          </Link>
          <ReviewButtons finding={finding} />
        </li>
      ))}
    </ul>
  );
}
