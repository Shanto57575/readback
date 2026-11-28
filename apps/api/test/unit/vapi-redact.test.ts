import { describe, expect, it } from "vitest";
import { redactVapiPayload } from "../../src/vapi/redact.js";

// The shape of a real end-of-call report (live call, 2026-11-28): Vapi copies the assistant,
// with our secret in three places.
const SECRET = "the-shared-secret";
const server = { url: "https://t.example/api/x", headers: { "X-Vapi-Secret": SECRET }, timeoutSeconds: 20 };
const report = {
  message: {
    type: "end-of-call-report",
    call: { id: "c1" },
    assistant: {
      name: "Readback",
      metadata: { app: "readback", transcriberConfig: "en" },
      server,
      model: { tools: [{ type: "function", function: { name: "submit_order" }, server }] },
    },
    toolWithToolCallList: [{ type: "function", server, toolCall: { id: "t1" } }],
    analysis: { summary: "ok" },
  },
};

describe("redactVapiPayload", () => {
  it("removes the secret everywhere Vapi copies it", () => {
    const clean = redactVapiPayload(report);
    expect(JSON.stringify(clean)).not.toContain(SECRET);
    expect(JSON.stringify(clean)).not.toContain("headers");
  });

  it("keeps what the processor reads", () => {
    const clean = redactVapiPayload(report) as typeof report;
    expect(clean.message.assistant).toEqual({ metadata: { app: "readback", transcriberConfig: "en" } });
    expect(clean.message.analysis).toEqual({ summary: "ok" });
    expect(clean.message.toolWithToolCallList[0]).toEqual({ type: "function", server: { url: server.url, timeoutSeconds: 20 }, toolCall: { id: "t1" } });
  });

  it("does not change the payload it was given", () => {
    redactVapiPayload(report);
    expect(report.message.assistant.server.headers["X-Vapi-Secret"]).toBe(SECRET);
  });

  it("passes through payloads without an assistant", () => {
    expect(redactVapiPayload({ message: { type: "status-update" } })).toEqual({ message: { type: "status-update" } });
    expect(redactVapiPayload(null)).toBeNull();
  });
});
