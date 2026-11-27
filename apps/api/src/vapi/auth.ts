import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import type { ConnectionAuth, Headers, VerifyResult } from "./types.js";

// Vapi server authentication (docs.vapi.ai/server-url/server-authentication):
// - bearer: `Authorization: Bearer <secret>`, or the legacy `X-Vapi-Secret: <secret>`
// - hmac: `x-signature` (sha256, hex by default) over `{timestamp}.{body}` by default, with the
//   Unix-ms time in `x-timestamp`. The bare body is accepted too until phase 4 confirms which.
// X-Vapi-Signature is deliberately ignored (architecture doc, section 6).

export const MAX_SIGNATURE_AGE_MS = 5 * 60 * 1000;

export function verifyVapiRequest(
  rawBody: Buffer,
  headers: Headers,
  auth: ConnectionAuth,
  nowMs: number,
): VerifyResult {
  return auth.authMode === "hmac"
    ? verifyHmac(rawBody, headers, auth.secret, nowMs)
    : verifyBearer(headers, auth.secret);
}

function verifyBearer(headers: Headers, secret: string): VerifyResult {
  const bearer = header(headers, "authorization")?.match(/^Bearer\s+(.+)$/i)?.[1];
  const presented = bearer ?? header(headers, "x-vapi-secret");
  if (!presented) return { ok: false, reason: "missing secret" };
  return safeEqual(presented.trim(), secret) ? { ok: true } : { ok: false, reason: "wrong secret" };
}

function verifyHmac(rawBody: Buffer, headers: Headers, secret: string, nowMs: number): VerifyResult {
  const signature = header(headers, "x-signature")?.trim().replace(/^sha256=/i, "");
  const timestamp = header(headers, "x-timestamp")?.trim();
  if (!signature || !timestamp) return { ok: false, reason: "missing signature" };

  const sentAtMs = toMilliseconds(timestamp);
  if (sentAtMs === null) return { ok: false, reason: "bad timestamp" };
  if (Math.abs(nowMs - sentAtMs) > MAX_SIGNATURE_AGE_MS) return { ok: false, reason: "stale" };

  const body = rawBody.toString("utf8");
  const formats = [
    { hmacFormat: "timestamp.body", signed: `${timestamp}.${body}` },
    { hmacFormat: "body", signed: body },
  ] as const;
  for (const { hmacFormat, signed } of formats) {
    const digest = createHmac("sha256", secret).update(signed).digest();
    const matches = [digest.toString("hex"), digest.toString("base64")];
    if (matches.some((expected) => safeEqual(signature, expected))) return { ok: true, hmacFormat };
  }
  return { ok: false, reason: "wrong signature" };
}

// Vapi sends Unix milliseconds; a 10-digit value is read as seconds.
function toMilliseconds(value: string): number | null {
  if (!/^\d{10,13}$/.test(value)) return null;
  const number = Number(value);
  return value.length <= 10 ? number * 1000 : number;
}

// Hashing first makes both sides the same length, so the compare takes constant time
// whatever the attacker sends.
function safeEqual(a: string, b: string): boolean {
  const hash = (text: string) => createHash("sha256").update(text).digest();
  return timingSafeEqual(hash(a), hash(b));
}

function header(headers: Headers, name: string): string | undefined {
  const value = headers[name];
  return Array.isArray(value) ? value[0] : value;
}
