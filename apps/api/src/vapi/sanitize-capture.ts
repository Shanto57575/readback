import { redactVapiPayload } from "./redact.js";

// Turns a captured Vapi body (VAPI_CAPTURE_DIR) into a payload that can be committed as a test
// fixture. On top of the secret redaction done at capture time, it replaces:
//   - every URL (recordings, logs, the Daily room, the monitor sockets, our tunnel), because
//     recording and log links are private and the room links let anyone join or listen
//   - the Vapi org and assistant ids, which identify the account
// The URL is replaced, not removed, so code that checks "is there a recording?" still works.

const URL_PREFIXES = ["http://", "https://", "wss://", "ws://"];
const ACCOUNT_ID_KEYS: Record<string, string> = { orgId: "org-redacted", assistantId: "assistant-redacted" };

export function sanitizeCapture(payload: unknown): unknown {
  return replaceValues(redactVapiPayload(payload), "");
}

function replaceValues(value: unknown, key: string): unknown {
  if (Array.isArray(value)) return value.map((item) => replaceValues(item, key));
  if (typeof value === "string") return replaceString(value, key);
  if (value === null || typeof value !== "object") return value;
  const out: Record<string, unknown> = {};
  for (const [childKey, child] of Object.entries(value)) out[childKey] = replaceValues(child, childKey);
  return out;
}

function replaceString(value: string, key: string): string {
  const fakeId = ACCOUNT_ID_KEYS[key];
  if (fakeId) return fakeId;
  if (URL_PREFIXES.some((prefix) => value.startsWith(prefix))) return `https://redacted.invalid/${key || "url"}`;
  return value;
}
