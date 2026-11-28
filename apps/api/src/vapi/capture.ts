import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import type { Logger } from "pino";
import { redactVapiPayload } from "./redact.js";

// Dev only (VAPI_CAPTURE_DIR): keeps each authenticated Vapi request body as a JSON file, to turn
// real payloads into test fixtures. Never the request headers, and the body is redacted first:
// Vapi copies our secret into it (see redact.ts).
// A failed write is logged and ignored: capturing must never break a live call.
export async function capturePayload(dir: string | undefined, kind: string, payload: unknown, logger: Logger): Promise<void> {
  if (!dir) return;
  const file = path.join(dir, `${new Date().toISOString().replace(/[:.]/g, "-")}-${kind}.json`);
  try {
    await mkdir(dir, { recursive: true });
    await writeFile(file, JSON.stringify(redactVapiPayload(payload), null, 1));
  } catch (err) {
    logger.warn({ err, kind }, "could not capture Vapi payload");
  }
}
