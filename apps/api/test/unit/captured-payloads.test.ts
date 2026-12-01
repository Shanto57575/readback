import { describe, expect, it } from "vitest";
import { vapiAdapter } from "../../src/vapi/adapter.js";
import { sanitizeCapture } from "../../src/vapi/sanitize-capture.js";
import { loadFixture } from "../helpers/vapi.js";

// Real Vapi bodies captured on 2026-11-28 (test/fixtures/vapi/captured, see docs/verification-log.md).
const captured = (name: string) => loadFixture(`captured/${name}`);
const CLEAN_CALL = "01a22270-5144-7004-b69d-91c8ec29116a";

describe("sanitizeCapture", () => {
  it("replaces URLs and account ids, keeps everything else, and drops headers", () => {
    const body = {
      message: {
        type: "end-of-call-report",
        call: { id: "c1", orgId: "real-org", webCallUrl: "https://vapi.daily.co/room" },
        artifact: { recordingUrl: "https://bucket.example/rec.wav", transcript: "AI: Hi" },
        monitor: { listenUrl: "wss://socket.example/listen" },
        toolWithToolCallList: [{ server: { url: "https://tunnel.example/tools", headers: { "X-Vapi-Secret": "s" } } }],
      },
    };
    expect(sanitizeCapture(body)).toEqual({
      message: {
        type: "end-of-call-report",
        call: { id: "c1", orgId: "org-redacted", webCallUrl: "https://redacted.invalid/webCallUrl" },
        artifact: { recordingUrl: "https://redacted.invalid/recordingUrl", transcript: "AI: Hi" },
        monitor: { listenUrl: "https://redacted.invalid/listenUrl" },
        toolWithToolCallList: [{ server: { url: "https://redacted.invalid/url" } }],
      },
    });
  });
});

describe("the adapter on captured payloads", () => {
  it("files status updates and tool calls under the real call id", () => {
    expect(vapiAdapter.dedupKey(captured("en-clean-status-in-progress"))).toBe(`status-update:${CLEAN_CALL}:in-progress`);
    expect(vapiAdapter.dedupKey(captured("en-clean-status-ended"))).toBe(`status-update:${CLEAN_CALL}:ended`);
    expect(vapiAdapter.envelope(captured("en-clean-submit-order"))).toEqual({ type: "tool-calls", callId: CLEAN_CALL });
  });

  it("reads a real English end-of-call report", () => {
    expect(vapiAdapter.normalize(captured("en-clean-eocr"))).toMatchObject({
      eventType: "end-of-call-report",
      providerCallId: CLEAN_CALL,
      status: "ended",
      endedReason: "assistant-ended-call",
      startedAt: new Date("2026-11-28T13:55:16.296Z"),
      endedAt: new Date("2026-11-28T13:56:12.258Z"),
      costMicros: 70_000,
      transcriberConfig: "en",
      transcript: expect.stringContaining("2 chicken burgers with extra cheese"),
      structuredDataSource: "analysis",
      structuredData: expect.objectContaining({ confirmedTotal: 560, customerLanguage: "en" }),
    });
  });

  it("reads a real Bangla report with the experiment label", () => {
    expect(vapiAdapter.normalize(captured("bn-t1-s1-eocr"))).toMatchObject({
      endedReason: "customer-ended-call",
      transcriberConfig: "T1",
      transcript: expect.stringContaining("গরুর বার্গার"),
      structuredData: expect.objectContaining({ customerLanguage: "bn", confirmedTotal: 820 }),
    });
  });
});
