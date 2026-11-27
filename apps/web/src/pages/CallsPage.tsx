import type { CallSummary } from "@readback/shared";
import { useState } from "react";
import { Link } from "react-router";
import { useCalls, type CallFilters } from "@/api/calls";
import { flattenPages } from "@/api/query";
import { DateRangeFields, FilterBar, FilterField, type DateInputs } from "@/components/filters/FilterBar";
import { EmptyState, ErrorState, LoadingState, PageHeader } from "@/components/PageState";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { SEVERITY_VARIANT } from "@/lib/findings";
import { dateInputToIso, formatDateTime, formatDuration } from "@/lib/format";

const HAS_FINDINGS: Record<string, boolean | undefined> = { "": undefined, yes: true, no: false };

export function CallsPage() {
  const [hasFindings, setHasFindings] = useState("");
  const [language, setLanguage] = useState("");
  const [dates, setDates] = useState<DateInputs>({ from: "", to: "" });
  const filters: CallFilters = {
    hasFindings: HAS_FINDINGS[hasFindings],
    language: language.trim() || undefined,
    from: dateInputToIso(dates.from, "start"),
    to: dateInputToIso(dates.to, "end"),
  };
  const calls = useCalls(filters);
  const items = flattenPages(calls.data?.pages);

  return (
    <div className="max-w-6xl">
      <PageHeader title="Calls" description="Every call the agent handled, newest first." />
      <FilterBar>
        <FilterField label="Findings">
          <NativeSelect value={hasFindings} onChange={(e) => setHasFindings(e.target.value)}>
            <option value="">Any</option>
            <option value="yes">With findings</option>
            <option value="no">Without findings</option>
          </NativeSelect>
        </FilterField>
        <FilterField label="Language">
          <Input className="h-9 w-28" placeholder="e.g. bn" value={language} onChange={(e) => setLanguage(e.target.value)} />
        </FilterField>
        <DateRangeFields value={dates} onChange={setDates} />
      </FilterBar>

      {calls.isPending ? (
        <LoadingState />
      ) : calls.isError ? (
        <ErrorState error={calls.error} onRetry={() => void calls.refetch()} />
      ) : items.length === 0 ? (
        <EmptyState title="No calls found">Calls appear here as soon as Vapi reports them.</EmptyState>
      ) : (
        <CallTable calls={items} />
      )}

      {calls.hasNextPage && (
        <Button className="mt-4" variant="outline" disabled={calls.isFetchingNextPage} onClick={() => void calls.fetchNextPage()}>
          Load more
        </Button>
      )}
    </div>
  );
}

function CallTable({ calls }: { calls: CallSummary[] }) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Time</TableHead>
          <TableHead>Duration</TableHead>
          <TableHead>Language</TableHead>
          <TableHead>Transcriber</TableHead>
          <TableHead>Findings</TableHead>
          <TableHead>Ticket</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {calls.map((call) => (
          <TableRow key={call.id}>
            <TableCell>
              <Link to={`/calls/${call.id}`} className="font-medium underline-offset-4 hover:underline">
                {formatDateTime(call.startedAt ?? call.createdAt)}
              </Link>
            </TableCell>
            <TableCell>{formatDuration(call.durationSec)}</TableCell>
            <TableCell>{call.detectedLanguage ?? "–"}</TableCell>
            <TableCell>{call.transcriberConfig ?? "–"}</TableCell>
            <TableCell>
              <FindingCounts counts={call.findingCounts} />
            </TableCell>
            <TableCell>{call.ticketStatus ? <Badge variant="outline">{call.ticketStatus}</Badge> : "–"}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

function FindingCounts({ counts }: { counts: CallSummary["findingCounts"] }) {
  const parts = (["high", "medium", "low"] as const).filter((severity) => counts[severity] > 0);
  if (parts.length === 0) return <Badge variant="success">clean</Badge>;
  return (
    <div className="flex gap-1">
      {parts.map((severity) => (
        <Badge key={severity} variant={SEVERITY_VARIANT[severity]}>
          {counts[severity]} {severity}
        </Badge>
      ))}
    </div>
  );
}
