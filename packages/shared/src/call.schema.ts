import type { ExtractedLineInput } from "./order.schema.js";
import type { FindingResponse } from "./finding.schema.js";
import type { TicketResponse } from "./ticket.schema.js";

// Responses of GET /api/calls and GET /api/calls/:id. Dates are ISO strings.
// costMicros is USD millionths (123400 = $0.1234).

export type CallSummary = {
  id: string;
  providerCallId: string;
  status: string;
  endedReason: string | null;
  startedAt: string | null;
  endedAt: string | null;
  durationSec: number | null;
  costMicros: number | null;
  detectedLanguage: string | null;
  createdAt: string;
  openFindings: number;
};

export type SnapshotResponse = {
  items: ExtractedLineInput[];
  statedTotal: number | null; // minor units
  source: "analysis" | "structured_output" | "tool_call";
};

export type CallDetail = Omit<CallSummary, "openFindings"> & {
  transcriptOriginal: string | null;
  summaryEn: string | null;
  snapshots: { requested: SnapshotResponse | null; confirmed: SnapshotResponse | null; sent: SnapshotResponse | null };
  findings: FindingResponse[]; // high severity first
  tickets: TicketResponse[];
};
