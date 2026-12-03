import type { StatsResponse } from "@readback/shared";
import { useState, type ReactNode } from "react";
import { useStats } from "@/api/stats";
import { DateRangeFields, FilterBar, type DateInputs } from "@/components/filters/FilterBar";
import { CountUp } from "@/components/CountUp";
import { ErrorState, LoadingState, PageHeader } from "@/components/PageState";
import { Panel } from "@/components/Panel";
import { findingLabel } from "@/lib/findings";
import { dateInputToIso, formatMoney, formatPercent } from "@/lib/format";
import { cn } from "@/lib/utils";

// Plain numbers and one bar list, no charts library. Every number covers the calls in the range.
export function StatsPage() {
  const [dates, setDates] = useState<DateInputs>({ from: "", to: "" });
  const stats = useStats({ from: dateInputToIso(dates.from, "start"), to: dateInputToIso(dates.to, "end") });

  return (
    <div>
      <PageHeader title="Stats" description="How your agent is doing, and how much to trust the checks, for the calls in the selected range." />
      <FilterBar>
        <DateRangeFields value={dates} onChange={setDates} />
      </FilterBar>
      {stats.isPending ? (
        <LoadingState />
      ) : stats.isError ? (
        <ErrorState error={stats.error} onRetry={() => void stats.refetch()} />
      ) : (
        <StatGrid stats={stats.data} />
      )}
    </div>
  );
}

function StatGrid({ stats }: { stats: StatsResponse }) {
  const atRisk = stats.valueAtRisk > 0;
  return (
    <div className="grid gap-6">
      <div className="grid gap-px overflow-hidden rounded-xl border bg-border sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Calls" value={<CountUp value={stats.totalCalls} />} />
        <Stat label="Orders submitted" value={<CountUp value={stats.ordersSubmitted} />} hint="Kitchen tickets the agent created" />
        <Stat label="Calls with a high-severity finding" value={formatPercent(stats.highSeverityCallRate)} />
        <Stat
          label="Value at risk"
          value={formatMoney(stats.valueAtRisk, stats.currency)}
          hint="Order totals of calls with a high-severity finding"
          tone={atRisk ? "text-high" : undefined}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <Panel title="Can you trust the checks?" description="From the findings people reviewed.">
          <div className="grid gap-px overflow-hidden rounded-lg border bg-border sm:grid-cols-2">
            <Stat
              label="False-positive rate"
              value={formatPercent(stats.falsePositiveRate)}
              hint={stats.reviewed === 0 ? "No findings reviewed yet" : `${stats.reviewed - stats.realErrors} of ${stats.reviewed} reviewed findings were false positives`}
            />
            <Stat label="Real errors confirmed" value={<CountUp value={stats.realErrors} />} hint={`${stats.reviewed} findings reviewed`} />
          </div>
        </Panel>
        <Panel title="Top problems" description="The findings raised most often.">
          <TopProblems rows={stats.topCodes} />
        </Panel>
      </div>
    </div>
  );
}

type StatProps = { label: string; value: ReactNode; hint?: string; tone?: string | undefined };

function Stat({ label, value, hint, tone }: StatProps) {
  return (
    <div className="grid content-start gap-1.5 bg-card p-5" aria-label={label}>
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className={cn("text-[2rem] leading-none font-bold tracking-[-0.03em] tabular", tone)}>{value}</p>
      {hint && <p className="text-xs leading-relaxed text-muted-foreground">{hint}</p>}
    </div>
  );
}

function TopProblems({ rows }: { rows: StatsResponse["topCodes"] }) {
  if (rows.length === 0) return <p className="text-sm text-muted-foreground">No findings in this range.</p>;
  const max = Math.max(...rows.map((row) => row.count));
  return (
    <ol className="grid gap-3 text-sm" aria-label="Top problems">
      {rows.map((row) => (
        <li key={row.code} className="grid gap-1.5">
          <div className="flex justify-between gap-4">
            <span>{findingLabel(row.code)}</span>
            <span className="font-semibold tabular">{row.count}</span>
          </div>
          <div className="h-1.5 rounded-full bg-muted" aria-hidden="true">
            <div className="bg-brand h-full rounded-full" style={{ width: `${(row.count / max) * 100}%` }} />
          </div>
        </li>
      ))}
    </ol>
  );
}
