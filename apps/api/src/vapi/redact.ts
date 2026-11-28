// Vapi copies the whole assistant into every message it sends, including the `server.headers`
// of the assistant and of each tool, where our shared secret (X-Vapi-Secret) lives. Nothing we
// store or capture may keep it. Seen in real payloads at:
//   message.assistant.server.headers, message.assistant.model.tools[].server.headers,
//   message.toolWithToolCallList[].server.headers
// So: every `headers` map anywhere is dropped, and `message.assistant` is cut down to the only
// part we read (its metadata, which holds the transcriber label).

export function redactVapiPayload(payload: unknown): unknown {
  const clean = withoutHeaders(payload);
  const message = (clean as { message?: Record<string, unknown> } | null)?.message;
  if (message && typeof message === "object" && message.assistant && typeof message.assistant === "object") {
    const { metadata } = message.assistant as { metadata?: unknown };
    message.assistant = metadata === undefined ? {} : { metadata };
  }
  return clean;
}

function withoutHeaders(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(withoutHeaders);
  if (value === null || typeof value !== "object") return value;
  const out: Record<string, unknown> = {};
  for (const [key, child] of Object.entries(value)) {
    if (key !== "headers") out[key] = withoutHeaders(child);
  }
  return out;
}
