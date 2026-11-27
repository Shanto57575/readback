import { z } from "zod";
import type { ExtractedLineInput } from "./order.schema.js";
import { dateRangeSchema, pageQuerySchema } from "./pagination.schema.js";
import type { FindingResponse } from "./finding.schema.js";
import type { TicketResponse } from "./ticket.schema.js";

// ?hasFindings=true|false&language=bn&from=&to= (dates filter by Call.createdAt).
export const callsQuerySchema = pageQuerySchema
  .extend({
    hasFindings: z.enum(["true", "false"]).transform((value) => value === "true").optional(),
    language: z.string().trim().min(1).max(20).optional(),
  })
  .and(dateRangeSchema);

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
  transcriberConfig: string | null;
  recordingUrl: string | null;
  createdAt: string;
  openFindings: number;
  findingCounts: { high: number; medium: number; low: number };
  ticketStatus: "new" | "preparing" | "ready" | "done" | null; // the latest ticket's
};

export type SnapshotResponse = {
  items: ExtractedLineInput[];
  statedTotal: number | null; // minor units
  source: "analysis" | "structured_output" | "tool_call";
};

export type CallDetail = Omit<CallSummary, "openFindings" | "findingCounts" | "ticketStatus"> & {
  transcriptOriginal: string | null;
  summaryEn: string | null;
  snapshots: { requested: SnapshotResponse | null; confirmed: SnapshotResponse | null; sent: SnapshotResponse | null };
  findings: FindingResponse[]; // high severity first
  tickets: TicketResponse[];
};
