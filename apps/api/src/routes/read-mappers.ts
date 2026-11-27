import type { CallSummary, FindingResponse, SnapshotResponse, TicketResponse } from "@readback/shared";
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
  createdAt: Date;
};

export function toCallBase(call: CallRow): Omit<CallSummary, "openFindings"> {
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
    createdAt: call.createdAt.toISOString(),
  };
}

type FindingRow = Omit<FindingResponse, "reviewedAt" | "createdAt" | "evidence"> & {
  evidence: unknown;
  reviewedAt: Date | null;
  createdAt: Date;
};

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
