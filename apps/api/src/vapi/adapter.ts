import { verifyVapiRequest } from "./auth.js";
import {
  endOfCallReportSchema,
  envelopeSchema,
  languageChangeSchema,
  statusUpdateSchema,
  type EndOfCallReport,
} from "./payload.schema.js";
import { turnLatenciesFromReport } from "./turn-latency.js";
import type { NormalizedCall, StructuredDataSource, VoiceProviderAdapter } from "./types.js";

// Vapi payload -> NormalizedCall. Every Vapi server message is { message: { type, call, ... } }.
export const vapiAdapter: VoiceProviderAdapter = {
  verifyRequest: verifyVapiRequest,
  envelope,
  dedupKey,
  normalize,
};

function envelope(payload: unknown): { type: string; callId: string } | null {
  const parsed = envelopeSchema.safeParse(payload);
  if (!parsed.success) return null;
  return { type: parsed.data.message.type, callId: parsed.data.message.call.id };
}

// The architecture doc's key is `${type}:${callId}`. A call sends several status updates
// (in-progress, then ended) and may change language more than once, so for those two types the
// new value is part of the key; otherwise the later update would be dropped as a duplicate.
function dedupKey(payload: unknown): string | null {
  const base = envelope(payload);
  if (!base) return null;
  const key = `${base.type}:${base.callId}`;

  const status = statusUpdateSchema.safeParse(payload);
  if (status.success) return `${key}:${status.data.message.status}`;
  const language = languageChangeSchema.safeParse(payload);
  if (language.success) return `${key}:${language.data.message.language}`;
  return key;
}

// A known type with an unexpected shape throws (ZodError) instead of returning null: the event
// is then stored with an error and retried, rather than silently treated as "not interesting".
function normalize(payload: unknown): NormalizedCall | null {
  switch (envelope(payload)?.type) {
    case "status-update": {
      const { call, status, endedReason } = statusUpdateSchema.parse(payload).message;
      return { eventType: "status-update", providerCallId: call.id, status, endedReason, raw: payload };
    }
    case "language-change-detected": {
      const { call, language } = languageChangeSchema.parse(payload).message;
      return {
        eventType: "language-change-detected",
        providerCallId: call.id,
        detectedLanguage: language,
        raw: payload,
      };
    }
    case "end-of-call-report":
      return normalizeReport(endOfCallReportSchema.parse(payload).message, payload);
    default:
      return null; // tool-calls (answered by the tool route), transcripts, hangs, etc.
  }
}

function normalizeReport(message: EndOfCallReport, raw: unknown): NormalizedCall {
  const startedAt = message.startedAt ? new Date(message.startedAt) : undefined;
  const endedAt = message.endedAt ? new Date(message.endedAt) : undefined;
  return {
    eventType: "end-of-call-report",
    providerCallId: message.call.id,
    status: "ended", // a report only arrives after the call ended
    endedReason: message.endedReason,
    startedAt,
    endedAt,
    // Vapi documents no duration field, so it is computed.
    durationSec: startedAt && endedAt ? Math.round((endedAt.getTime() - startedAt.getTime()) / 1000) : undefined,
    costMicros: message.cost === undefined ? undefined : Math.round(message.cost * 1_000_000),
    transcript: message.artifact?.transcript,
    recordingUrl: httpUrlOrUndefined(message.artifact?.recordingUrl),
    summary: message.analysis?.summary,
    transcriberConfig: transcriberLabelOf(message),
    ...structuredDataOf(message),
    turnLatencies: turnLatenciesFromReport(raw),
    raw,
  };
}

// The experiment label vapi:setup puts in the assistant's metadata; Vapi copies the assistant
// into the report (verified on a live call). GET /call has no assistant, so reconciled calls
// have no label.
function transcriberLabelOf(message: EndOfCallReport): string | undefined {
  const assistant = (message as { assistant?: { metadata?: { transcriberConfig?: unknown } } }).assistant;
  const label = assistant?.metadata?.transcriberConfig;
  return typeof label === "string" && label.length <= 40 ? label : undefined;
}

// The dashboard puts this in an <audio> tag, so only plain web URLs are kept.
function httpUrlOrUndefined(value: string | undefined): string | undefined {
  return value && /^https?:\/\/\S+$/i.test(value) ? value : undefined;
}

// Legacy analysis.structuredData wins when present; otherwise artifact.structuredOutputs is
// read as { [output name]: result }. Phase 4 names the outputs requestedOrder, confirmedOrder
// and confirmedTotal.
function structuredDataOf(
  message: EndOfCallReport,
): { structuredData?: Record<string, unknown>; structuredDataSource?: StructuredDataSource } {
  const legacy = message.analysis?.structuredData;
  if (legacy) return { structuredData: legacy, structuredDataSource: "analysis" };

  const outputs = message.artifact?.structuredOutputs;
  if (!outputs) return {};
  const byName = Object.fromEntries(Object.values(outputs).map((output) => [output.name, output.result]));
  return { structuredData: byName, structuredDataSource: "structured_output" };
}
