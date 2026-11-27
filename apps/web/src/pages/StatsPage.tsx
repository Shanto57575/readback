import type { StatsResponse } from "@readback/shared";
import { useState, type ReactNode } from "react";
import { useStats } from "@/api/stats";
import { DateRangeFields, FilterBar, type DateInputs } from "@/components/filters/FilterBar";
import { ErrorState, LoadingState, PageHeader } from "@/components/PageState";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { findingLabel } from "@/lib/findings";
import { dateInputToIso, formatMoney, formatPercent } from "@/lib/format";

// Plain number cards, no charts library. Every number covers the calls in the chosen range.
export function StatsPage() {
  const [dates, setDates] = useState<DateInputs>({ from: "", to: "" });
  const stats = useStats({ from: dateInputToIso(dates.from, "start"), to: dateInputToIso(dates.to, "end") });

  return (
    <div className="max-w-5xl">
      <PageHeader title="Stats" description="How the agent is doing, for the calls in the selected range." />
      <FilterBar>
        <DateRangeFields value={dates} onChange={setDates} />
      </FilterBar>
      {stats.isPending ? (
        <LoadingState />
      ) : stats.isError ? (
        <ErrorState error={stats.error} onRetry={() => void stats.refetch()} />
      ) : (
        <StatCards stats={stats.data} />
      )}
    </div>
  );
}

function StatCards({ stats }: { stats: StatsResponse }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      <Stat label="Calls" value={stats.totalCalls} />
      <Stat label="Orders submitted" value={stats.ordersSubmitted} hint="Kitchen tickets the agent created" />
      <Stat label="Calls with a high-severity finding" value={formatPercent(stats.highSeverityCallRate)} />
      <Stat label="Value at risk" value={formatMoney(stats.valueAtRisk, stats.currency)} hint="Order totals of calls with a high-severity finding" />
      <Stat
        label="False-positive rate"
        value={formatPercent(stats.falsePositiveRate)}
        hint={stats.reviewed === 0 ? "No findings reviewed yet" : `${stats.reviewed - stats.realErrors} of ${stats.reviewed} reviewed findings were false positives`}
      />
      <Stat label="Real errors confirmed" value={stats.realErrors} hint={`${stats.reviewed} findings reviewed`} />
      <Card className="gap-3 sm:col-span-2 lg:col-span-3">
        <CardHeader>
          <CardTitle>Top problems</CardTitle>
        </CardHeader>
        <CardContent>
          {stats.topCodes.length === 0 ? (
            <p className="text-sm text-muted-foreground">No findings in this range.</p>
          ) : (
            <ol className="grid gap-1 text-sm" aria-label="Top problems">
              {stats.topCodes.map((row) => (
                <li key={row.code} className="flex justify-between gap-4">
                  <span>{findingLabel(row.code)}</span>
                  <span className="font-medium tabular-nums">{row.count}</span>
                </li>
              ))}
            </ol>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function Stat({ label, value, hint }: { label: string; value: ReactNode; hint?: string }) {
  return (
    <Card className="gap-2" aria-label={label}>
      <CardHeader>
        <CardDescription>{label}</CardDescription>
        <CardTitle className="text-3xl tabular-nums">{value}</CardTitle>
      </CardHeader>
      {hint && <CardContent className="text-xs text-muted-foreground">{hint}</CardContent>}
    </Card>
  );
}
