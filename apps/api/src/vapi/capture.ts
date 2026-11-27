import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import type { Request } from "express";
import type { Logger } from "pino";

// Dev only (VAPI_CAPTURE_DIR): keeps each authenticated Vapi request body as a JSON file, to turn
// real payloads into test fixtures. Bodies only, never headers (they carry the secret).
// A failed write is logged and ignored: capturing must never break a live call.
export async function capturePayload(dir: string | undefined, kind: string, req: Request, logger: Logger): Promise<void> {
  if (!dir || !Buffer.isBuffer(req.body)) return;
  const file = path.join(dir, `${new Date().toISOString().replace(/[:.]/g, "-")}-${kind}.json`);
  try {
    await mkdir(dir, { recursive: true });
    await writeFile(file, req.body);
  } catch (err) {
    logger.warn({ err, kind }, "could not capture Vapi payload");
  }
}
