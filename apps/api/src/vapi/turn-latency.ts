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
// TODO(human): write this mapping. Field names:
//   transcriberLatency -> sttMs, modelLatency -> llmMs, voiceLatency -> ttsMs,
//   endpointingLatency -> endpointingMs, turnLatency -> totalMs
// A stage Vapi didn't measure must become null (shown as "–"), never 0. The names in
// `unmeasured` seen so far are "transcriber", "model", "voice" and "endpointing". Two things to decide:
//   1. In bn-t1-s1-r2 turn 1, transcriberLatency is 881 but "transcriber" is in `unmeasured`.
//      Which one do you trust?
//   2. In bn-t1-s1-r2 turn 4, transcriberLatency is 0 and is NOT in `unmeasured`. Is that a real
//      0 ms, or also "not measured"?
// The tests for this are in test/unit/turn-latency.test.ts ("mapping one Vapi turn"); remove the
// `.skip` there once this is written. Until then every stage shows "–".
export function toTurnLatency(_turn: VapiTurn, turn: number): TurnLatency {
  return { turn, sttMs: null, llmMs: null, ttsMs: null, endpointingMs: null, totalMs: null };
}
