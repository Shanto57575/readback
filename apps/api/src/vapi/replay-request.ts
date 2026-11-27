import { createHmac } from "node:crypto";

// Builds the HTTP request Vapi would send for a payload: tool calls go to the tool URL,
// everything else to the webhook. Signed like Vapi (bearer, or HMAC over "{timestamp}.{body}").
// Used by `pnpm replay` and phase 3's demo mode.

export type ReplayConnection = { id: string; authMode: "bearer" | "hmac"; secret: string };
export type ReplayRequest = { url: string; headers: Record<string, string>; body: string };

export function buildReplayRequest(
  payload: unknown,
  connection: ReplayConnection,
  baseUrl: string,
  nowMs: number,
  callIdOverride?: string,
): ReplayRequest {
  const message = messageOf(payload);
  const finalPayload = callIdOverride ? withCallId(payload, callIdOverride) : payload;
  const body = JSON.stringify(finalPayload);
  const base = baseUrl.replace(/\/+$/, "");
  const url =
    message.type === "tool-calls"
      ? `${base}/api/vapi/${connection.id}/tools`
      : `${base}/api/webhooks/vapi/${connection.id}`;
  return { url, headers: { "content-type": "application/json", ...authHeaders(body, connection, nowMs) }, body };
}

function authHeaders(body: string, connection: ReplayConnection, nowMs: number): Record<string, string> {
  if (connection.authMode === "bearer") return { authorization: `Bearer ${connection.secret}` };
  const signature = createHmac("sha256", connection.secret).update(`${nowMs}.${body}`).digest("hex");
  return { "x-signature": signature, "x-timestamp": String(nowMs) };
}

function messageOf(payload: unknown): { type: string } {
  const message = (payload as { message?: { type?: unknown } } | null)?.message;
  if (!message || typeof message.type !== "string") {
    throw new Error("Not a Vapi payload: expected { message: { type, ... } }");
  }
  return { type: message.type };
}

// The same fixture can be replayed as a new call: tool call and report then share this id.
function withCallId(payload: unknown, callId: string): unknown {
  const copy = structuredClone(payload) as { message: { call?: { id?: string } } };
  copy.message.call = { ...copy.message.call, id: callId };
  return copy;
}
