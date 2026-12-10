import type { TurnLatency } from "@readback/shared";

// The provider-neutral shapes the processor works with. Only Vapi implements them for now;
// the interface exists so a Retell adapter could be added without touching the processor.

export type ConnectionAuth = { authMode: "bearer" | "hmac"; secret: string };

export type Headers = Record<string, string | string[] | undefined>;

// Which signed string matched, so the verification log can record what Vapi really uses.
export type VerifyResult =
  | { ok: true; hmacFormat?: "timestamp.body" | "body" }
  | { ok: false; reason: string };

export type StructuredDataSource = "analysis" | "structured_output";

export type NormalizedCall = {
  eventType: "status-update" | "end-of-call-report" | "language-change-detected";
  providerCallId: string;
  status?: string;
  endedReason?: string;
  startedAt?: Date;
  endedAt?: Date;
  durationSec?: number;
  costMicros?: number; // USD millionths
  transcript?: string;
  recordingUrl?: string; // http(s) only
  summary?: string;
  detectedLanguage?: string;
  transcriberConfig?: string; // phase-4 experiment label (T1, T2, en)
  // Holds requestedOrder / confirmedOrder / confirmedTotal; checked by the processor.
  structuredData?: Record<string, unknown>;
  structuredDataSource?: StructuredDataSource;
  turnLatencies?: TurnLatency[]; // STT/LLM/TTS ms per turn, when the provider measured them
  raw: unknown;
};

export interface VoiceProviderAdapter {
  verifyRequest(rawBody: Buffer, headers: Headers, auth: ConnectionAuth, nowMs: number): VerifyResult;
  // The message type and call id, or null when the body is not a message we can file.
  envelope(payload: unknown): { type: string; callId: string } | null;
  dedupKey(payload: unknown): string | null;
  normalize(payload: unknown): NormalizedCall | null; // null = an event type we ignore
}
