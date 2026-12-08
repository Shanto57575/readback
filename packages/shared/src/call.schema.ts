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

// How long each stage of one conversation turn took, in milliseconds. null = the provider did
// not measure it (shown as "–", never as 0).
export const latencyStagesSchema = z.object({
  sttMs: z.number().nonnegative().nullable(), // speech-to-text
  llmMs: z.number().nonnegative().nullable(), // the model's answer
  ttsMs: z.number().nonnegative().nullable(), // text-to-speech
  endpointingMs: z.number().nonnegative().nullable(), // waiting to be sure the caller finished
  totalMs: z.number().nonnegative().nullable(), // caller stops talking -> agent starts talking
});
export const turnLatencySchema = latencyStagesSchema.extend({ turn: z.number().int().positive() });
export const turnLatenciesSchema = z.array(turnLatencySchema);

export type LatencyStages = z.infer<typeof latencyStagesSchema>;
export type TurnLatency = z.infer<typeof turnLatencySchema>;
// Per call: every turn, plus the median (p50) and p95 of each stage over the measured turns.
export type CallLatency = { turns: TurnLatency[]; p50: LatencyStages; p95: LatencyStages };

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
  latency: CallLatency | null; // null when the report had no per-turn metrics
};
