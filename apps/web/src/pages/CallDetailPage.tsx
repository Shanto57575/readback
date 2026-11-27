import type { CallDetail } from "@readback/shared";
import type { ReactNode } from "react";
import { useMemo } from "react";
import { Link, useParams } from "react-router";
import { useMe } from "@/api/auth";
import { useCall } from "@/api/calls";
import { ApiError } from "@/api/client";
import { useMenu } from "@/api/menu";
import { CallFindings } from "@/components/calls/CallFindings";
import { OrderDiff } from "@/components/calls/OrderDiff";
import { EmptyState, ErrorState, LoadingState, PageHeader } from "@/components/PageState";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
    // table scrolls sideways inside its card instead of pushing the page off screen.
    <div className="grid max-w-6xl grid-cols-[minmax(0,1fr)] gap-6">
      <PageHeader
        title={`Call ${formatDateTime(data.startedAt ?? data.createdAt)}`}
        description={data.providerCallId}
        actions={<Link to="/calls" className="text-sm underline-offset-4 hover:underline">All calls</Link>}
      />
      <CallFacts call={data} />

      <Section title="Order: requested, confirmed, sent">
        <OrderDiff snapshots={data.snapshots} menu={verifierMenu} currency={currency} />
      </Section>

      <Section title={`Findings (${data.findings.length})`}>
        <CallFindings findings={data.findings} currency={currency} />
      </Section>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-6 md:grid-cols-2">
        <Section title="Transcript (as stored)">
          <p className="max-h-96 overflow-y-auto text-sm whitespace-pre-wrap">{data.transcriptOriginal ?? "No transcript."}</p>
        </Section>
        <Section title="Summary (English)">
          <p className="text-sm">{data.summaryEn ?? "No summary."}</p>
          {data.recordingUrl && (
            <audio controls preload="none" src={data.recordingUrl} className="mt-4 w-full" aria-label="Call recording" />
          )}
        </Section>
      </div>

      {data.tickets.length > 0 && (
        <Section title="Kitchen tickets">
          <ul className="grid gap-1 text-sm">
            {data.tickets.map((ticket) => (
              <li key={ticket.id} className="flex gap-3">
                <Badge variant="outline">{ticket.status}</Badge>
                <span>{formatMoney(ticket.total, currency)}</span>
                <span className="text-muted-foreground">{formatDateTime(ticket.createdAt)}</span>
              </li>
            ))}
          </ul>
        </Section>
      )}
    </div>
  );
}

function CallFacts({ call }: { call: CallDetail }) {
  const facts: [string, ReactNode][] = [
    ["Status", <Badge key="s" variant="outline">{call.status}</Badge>],
    ["Duration", formatDuration(call.durationSec)],
    ["Ended", call.endedReason ?? "–"],
    ["Language", call.detectedLanguage ?? "–"],
    ["Transcriber", call.transcriberConfig ?? "–"],
    ["Cost", formatUsdMicros(call.costMicros)],
  ];
  return (
    <dl className="grid grid-cols-2 gap-3 rounded-lg border p-4 text-sm sm:grid-cols-3 lg:grid-cols-6">
      {facts.map(([label, value]) => (
        <div key={label}>
          <dt className="text-xs text-muted-foreground">{label}</dt>
          <dd className="font-medium">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Card className="gap-4">
      <CardHeader>
        <CardTitle>{title}</CardTitle>
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}
