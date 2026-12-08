import type { CallDetail } from "@readback/shared";
import { ArrowLeft } from "lucide-react";
import type { ReactNode } from "react";
import { useMemo } from "react";
import { Link, useParams } from "react-router";
import { useMe } from "@/api/auth";
import { useCall } from "@/api/calls";
import { ApiError } from "@/api/client";
import { useMenu } from "@/api/menu";
import { CallFindings } from "@/components/calls/CallFindings";
import { OrderDiff } from "@/components/calls/OrderDiff";
import { Transcript } from "@/components/calls/Transcript";
import { TurnLatency } from "@/components/calls/TurnLatency";
import { EmptyState, ErrorState, LoadingState, PageHeader } from "@/components/PageState";
import { Panel } from "@/components/Panel";
import { Badge } from "@/components/ui/badge";
import { formatDateTime, formatDuration, formatMoney, formatUsdMicros } from "@/lib/format";
import { toVerifierMenu } from "@/lib/verifier-menu";

export function CallDetailPage() {
  const { id = "" } = useParams();
  const call = useCall(id);
  const menu = useMenu();
  const currency = useMe().data?.restaurant.currency ?? "BDT";
  const verifierMenu = useMemo(() => (menu.data ? toVerifierMenu(menu.data) : null), [menu.data]);

  if (call.isPending || menu.isPending) return <LoadingState />;
  if (call.isError && call.error instanceof ApiError && call.error.status === 404) {
    return <EmptyState title="Call not found">It may belong to another restaurant, or the link is wrong.</EmptyState>;
  }
  if (call.isError) return <ErrorState error={call.error} onRetry={() => void call.refetch()} />;
  if (menu.isError || !verifierMenu) return <ErrorState error={menu.error ?? new Error("Menu missing")} onRetry={() => void menu.refetch()} />;

  const data = call.data;
  return (
    // minmax(0, 1fr): the column may shrink below the diff table's width, so on a phone the
    // table scrolls sideways inside its panel instead of pushing the page off screen.
    <div className="grid grid-cols-[minmax(0,1fr)] gap-6">
      <div className="-mb-4">
        <Link to="/calls" className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-4" aria-hidden="true" />
          All calls
        </Link>
      </div>
      <PageHeader
        title={`Call ${formatDateTime(data.startedAt ?? data.createdAt)}`}
        description={<span className="text-xs break-all">{data.providerCallId}</span>}
        actions={<Verdict count={data.findings.length} />}
      />
      <CallFacts call={data} />

      <Panel title="The order, three times" description="What the customer asked for, what the agent confirmed, and what the kitchen got.">
        <OrderDiff snapshots={data.snapshots} menu={verifierMenu} currency={currency} />
      </Panel>

      <Panel title={`Findings (${data.findings.length})`}>
        <CallFindings findings={data.findings} currency={currency} />
      </Panel>

      {data.latency && (
        <Panel title="Latency per turn" description="How long the caller waited each time, as Vapi measured it. – means not measured.">
          <TurnLatency latency={data.latency} />
        </Panel>
      )}

      <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <Panel title="Transcript" description="As the transcriber heard it.">
          <Transcript text={data.transcriptOriginal} />
        </Panel>
        <div className="grid content-start gap-6">
          <Panel title="Summary" description="Written in English after the call.">
            <p className="text-sm leading-relaxed">{data.summaryEn ?? "No summary."}</p>
            {data.recordingUrl && <audio controls preload="none" src={data.recordingUrl} className="mt-4 w-full" aria-label="Call recording" />}
          </Panel>
          {data.tickets.length > 0 && <Tickets tickets={data.tickets} currency={currency} />}
        </div>
      </div>
    </div>
  );
}

function Verdict({ count }: { count: number }) {
  if (count === 0) return <Badge variant="success" className="px-3 py-1 text-sm">All checks passed</Badge>;
  return (
    <Badge variant="high" className="px-3 py-1 text-sm">
      {count === 1 ? "1 problem found" : `${count} problems found`}
    </Badge>
  );
}

function Tickets({ tickets, currency }: { tickets: CallDetail["tickets"]; currency: string }) {
  return (
    <Panel title="Kitchen tickets">
      <ul className="grid gap-2 text-sm">
        {tickets.map((ticket) => (
          <li key={ticket.id} className="flex items-center gap-3">
            <Badge variant="outline" className="capitalize">
              {ticket.status}
            </Badge>
            <span className="font-semibold tabular">{formatMoney(ticket.total, currency)}</span>
            <span className="ml-auto text-muted-foreground">{formatDateTime(ticket.createdAt)}</span>
          </li>
        ))}
      </ul>
    </Panel>
  );
}

function CallFacts({ call }: { call: CallDetail }) {
  const facts: [string, ReactNode][] = [
    ["Status", <span key="s" className="capitalize">{call.status}</span>],
    ["Duration", formatDuration(call.durationSec)],
    ["Ended", call.endedReason ?? "–"],
    ["Language", call.detectedLanguage ?? "–"],
    ["Transcriber", call.transcriberConfig ?? "–"],
    ["Voice cost", formatUsdMicros(call.costMicros)],
  ];
  return (
    <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border bg-border sm:grid-cols-3 lg:grid-cols-6">
      {facts.map(([label, value]) => (
        <div key={label} className="grid gap-1 bg-card px-4 py-3">
          <dt className="text-xs text-muted-foreground">{label}</dt>
          <dd className="truncate text-sm font-semibold tabular" title={typeof value === "string" ? value : undefined}>{value}</dd>
        </div>
      ))}
    </dl>
  );
}
