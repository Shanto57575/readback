import type { CallSummary } from "@readback/shared";
import { PhoneCall } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";
import { useCalls, type CallFilters } from "@/api/calls";
import { DateRangeFields, FilterBar, FilterField, type DateInputs } from "@/components/filters/FilterBar";
import { EmptyState, ErrorState, LoadingState, PageHeader } from "@/components/PageState";
import { Badge } from "@/components/ui/badge";
import { Pagination } from "@/components/Pagination";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { SEVERITY_VARIANT } from "@/lib/findings";
import { dateInputToIso, formatDateTime, formatDuration } from "@/lib/format";
import { usePaging } from "@/lib/paging";

const HAS_FINDINGS: Record<string, boolean | undefined> = {
  "": undefined,
  yes: true,
  no: false,
};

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
  const paging = usePaging();
  const calls = useCalls(filters, { page: paging.page, limit: paging.limit });
  const data = calls.data;

  return (
    <div>
      <PageHeader title="Calls" description="Every call your agent handled, newest first. Open one to see the order three times over." />
      <FilterBar>
        <FilterField label="Findings">
          <NativeSelect value={hasFindings} onChange={(e) => (setHasFindings(e.target.value), paging.reset())}>
            <option value="">Any</option>
            <option value="yes">With findings</option>
            <option value="no">Without findings</option>
          </NativeSelect>
        </FilterField>
        <FilterField label="Language">
          <Input className="h-9 w-28" placeholder="e.g. bn" value={language} onChange={(e) => (setLanguage(e.target.value), paging.reset())} />
        </FilterField>
        <DateRangeFields value={dates} onChange={(next) => (setDates(next), paging.reset())} />
      </FilterBar>

      {calls.isPending ? (
        <LoadingState />
      ) : calls.isError ? (
        <ErrorState error={calls.error} onRetry={() => void calls.refetch()} />
      ) : !data || data.items.length === 0 ? (
        <EmptyState title="No calls found" icon={PhoneCall}>
          Calls appear here as soon as your voice agent reports them. Try a demo call from the sidebar.
        </EmptyState>
      ) : (
        <div className="grid gap-5">
          <CallTable calls={data.items} />
          <Pagination
            page={data.page}
            pageCount={data.pageCount}
            total={data.total}
            limit={paging.limit}
            onPageChange={paging.setPage}
            onLimitChange={paging.setLimit}
          />
        </div>
      )}
    </div>
  );
}

function CallTable({ calls }: { calls: CallSummary[] }) {
  return (
    <div className="overflow-hidden rounded-xl border bg-card">
      <Table>
        <TableHeader className="bg-muted/50">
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
                <Link to={`/calls/${call.id}`} className="font-semibold text-primary underline-offset-4 tabular hover:underline">
                  {formatDateTime(call.startedAt ?? call.createdAt)}
                </Link>
              </TableCell>
              <TableCell className="tabular">{formatDuration(call.durationSec)}</TableCell>
              <TableCell>{call.detectedLanguage ?? "–"}</TableCell>
              <TableCell>{call.transcriberConfig ?? "–"}</TableCell>
              <TableCell>
                <FindingCounts counts={call.findingCounts} />
              </TableCell>
              <TableCell>
                {call.ticketStatus ? (
                  <Badge variant="outline" className="capitalize">
                    {call.ticketStatus}
                  </Badge>
                ) : (
                  <span className="text-muted-foreground">None</span>
                )}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

function FindingCounts({ counts }: { counts: CallSummary["findingCounts"] }) {
  const parts = (["high", "medium", "low"] as const).filter((severity) => counts[severity] > 0);
  if (parts.length === 0)
    return (
      <Badge variant="success" className="capitalize">
        clean
      </Badge>
    );
  return (
    <div className="flex flex-wrap gap-1">
      {parts.map((severity) => (
        <Badge key={severity} variant={SEVERITY_VARIANT[severity]}>
          {counts[severity]} {severity}
        </Badge>
      ))}
    </div>
  );
}
