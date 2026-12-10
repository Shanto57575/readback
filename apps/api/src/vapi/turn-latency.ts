import type { TurnLatency } from "@readback/shared";
import { z } from "zod";

// Vapi's per-turn latency, from the end-of-call report: message.artifact.performanceMetrics.
// Field names come from the real reports in test/fixtures/vapi/captured (Nov–Dec 2026); Vapi's
// docs don't describe them. Every captured turn looks like:
//   { transcriberLatency: 881, modelLatency: 563, voiceLatency: 657, endpointingLatency: 1501,
//     turnLatency: 3627, unmeasured: ["transcriber"] }
// `unmeasured` is left out when every stage was measured.
//
// Latency is nice to have: a report whose metrics look different still gets processed, just
// without latency. That's why this is a separate safeParse and not part of endOfCallReportSchema
// (a parse error there would fail the whole report).

const vapiTurnSchema = z.looseObject({
  transcriberLatency: z.number().optional(),
  modelLatency: z.number().optional(),
  voiceLatency: z.number().optional(),
  endpointingLatency: z.number().optional(),
  turnLatency: z.number().optional(),
  unmeasured: z.array(z.string()).optional(),
});
export type VapiTurn = z.infer<typeof vapiTurnSchema>;

const reportMetricsSchema = z.looseObject({
  message: z.looseObject({
    artifact: z.looseObject({
      performanceMetrics: z.looseObject({ turnLatencies: z.array(vapiTurnSchema) }),
    }),
  }),
});

// Raw end-of-call report (as stored in Call.raw) -> one entry per turn, numbered from 1.
// undefined when the report has no per-turn metrics.
export function turnLatenciesFromReport(raw: unknown): TurnLatency[] | undefined {
  const parsed = reportMetricsSchema.safeParse(raw);
  if (!parsed.success) return undefined;
  return parsed.data.message.artifact.performanceMetrics.turnLatencies.map((turn, index) => toTurnLatency(turn, index + 1));
}

// One Vapi turn -> Readback's provider-neutral TurnLatency (the same shape a self-built
// Twilio -> Deepgram -> LLM -> ElevenLabs pipeline will write later).
//
// A stage is null ("–" on the page, never 0) when:
//   - Vapi lists it in `unmeasured`, even if it sent a number (bn-t1-s1-r2 turn 1 has
//     transcriberLatency 881 with "transcriber" unmeasured: Vapi's own flag wins), or
//   - the value is missing, or
//   - the value is 0: no real stage takes 0 ms. bn-t1-s1-r2 turn 4 has transcriberLatency 0
//     without the flag, on a turn where model and voice were unmeasured too.
// The total is Vapi's turnLatency as sent: it has no `unmeasured` name.
export function toTurnLatency(vapiTurn: VapiTurn, turn: number): TurnLatency {
  const unmeasured = new Set(vapiTurn.unmeasured ?? []);
  const stage = (name: string, ms: number | undefined) => (unmeasured.has(name) || !ms ? null : ms);
  return {
    turn,
    sttMs: stage("transcriber", vapiTurn.transcriberLatency),
    llmMs: stage("model", vapiTurn.modelLatency),
    ttsMs: stage("voice", vapiTurn.voiceLatency),
    endpointingMs: stage("endpointing", vapiTurn.endpointingLatency),
    totalMs: vapiTurn.turnLatency ?? null,
  };
}
