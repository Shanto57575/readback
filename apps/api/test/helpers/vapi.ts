import { createHmac } from "node:crypto";
import { readFileSync } from "node:fs";

// Loads a hand-written Vapi payload from test/fixtures/vapi.
export function loadFixture(name: string): Record<string, unknown> {
  const url = new URL(`../fixtures/vapi/${name}.json`, import.meta.url);
  return JSON.parse(readFileSync(url, "utf8")) as Record<string, unknown>;
}

// Signs a body the way Vapi's HMAC credential does by default: sha256 hex of "{timestamp}.{body}".
export function hmacHeaders(body: string, secret: string, timestampMs: number) {
  const signature = createHmac("sha256", secret).update(`${timestampMs}.${body}`).digest("hex");
  return { "x-signature": signature, "x-timestamp": String(timestampMs) };
}
