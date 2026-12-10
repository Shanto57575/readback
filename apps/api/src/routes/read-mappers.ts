import type { CallDetail, FindingResponse, SnapshotResponse, TicketResponse } from "@readback/shared";
import { parseTicketLines } from "../tickets/ticket-lines.js";
import { iso } from "./pagination.js";

// Database rows -> API responses. Only listed fields leave the server (never `raw`).

type CallRow = {
  id: string;
  providerCallId: string;
  status: string;
  endedReason: string | null;
  startedAt: Date | null;
  endedAt: Date | null;
  durationSec: number | null;
  costMicros: number | null;
  detectedLanguage: string | null;
  transcriberConfig: string | null;
  recordingUrl: string | null;
  createdAt: Date;
};

type CallBase = Omit<CallDetail, "transcriptOriginal" | "summaryEn" | "snapshots" | "findings" | "tickets" | "latency">;

export function toCallBase(call: CallRow): CallBase {
  return {
    id: call.id,
    providerCallId: call.providerCallId,
    status: call.status,
    endedReason: call.endedReason,
    startedAt: iso(call.startedAt),
    endedAt: iso(call.endedAt),
    durationSec: call.durationSec,
    costMicros: call.costMicros,
    detectedLanguage: call.detectedLanguage,
    transcriberConfig: call.transcriberConfig,
    // Our own link: Vapi's stored URL is private (see vapi/recording.ts).
    recordingUrl: call.recordingUrl ? `/api/calls/${call.id}/recording` : null,
    createdAt: call.createdAt.toISOString(),
  };
}

type FindingRow = Omit<FindingResponse, "reviewedAt" | "createdAt" | "evidence" | "call"> & {
  evidence: unknown;
  reviewedAt: Date | null;
  createdAt: Date;
  call: { id: string; providerCallId: string; startedAt: Date | null; createdAt: Date };
};

// Every finding query includes this, so a row can link to its call and show the call time.
export const findingCallSelect = {
  call: { select: { id: true, providerCallId: true, startedAt: true, createdAt: true } },
} as const;

export function toFinding(finding: FindingRow): FindingResponse {
  return {
    id: finding.id,
    callId: finding.callId,
    code: finding.code,
    severity: finding.severity,
    message: finding.message,
    evidence: finding.evidence as Record<string, unknown>,
    reviewStatus: finding.reviewStatus,
    reviewedAt: iso(finding.reviewedAt),
    createdAt: finding.createdAt.toISOString(),
    call: {
      id: finding.call.id,
      providerCallId: finding.call.providerCallId,
      startedAt: iso(finding.call.startedAt),
      createdAt: finding.call.createdAt.toISOString(),
    },
  };
}

type TicketRow = Omit<TicketResponse, "items" | "createdAt"> & { items: unknown; createdAt: Date };

export function toTicket(ticket: TicketRow): TicketResponse {
  return {
    id: ticket.id,
    callId: ticket.callId,
    providerCallId: ticket.providerCallId,
    items: parseTicketLines(ticket.items),
    total: ticket.total,
    status: ticket.status,
    createdAt: ticket.createdAt.toISOString(),
  };
}

type SnapshotRow = { kind: "requested" | "confirmed" | "sent"; items: unknown; statedTotal: number | null; source: SnapshotResponse["source"] };

export function toSnapshots(rows: SnapshotRow[]) {
  const find = (kind: SnapshotRow["kind"]): SnapshotResponse | null => {
    const row = rows.find((snapshot) => snapshot.kind === kind);
    return row ? { items: row.items as SnapshotResponse["items"], statedTotal: row.statedTotal, source: row.source } : null;
  };
  return { requested: find("requested"), confirmed: find("confirmed"), sent: find("sent") };
}
