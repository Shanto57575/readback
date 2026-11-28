import { describe, expect, it } from "vitest";
import { vapiAdapter } from "../../src/vapi/adapter.js";
import { loadFixture } from "../helpers/vapi.js";

describe("envelope and dedupKey", () => {
  it("reads type and message.call.id", () => {
    expect(vapiAdapter.envelope(loadFixture("eocr-clean"))).toEqual({
      type: "end-of-call-report",
      callId: "call-clean-1",
    });
    expect(vapiAdapter.dedupKey(loadFixture("eocr-clean"))).toBe("end-of-call-report:call-clean-1");
  });

  it("gives a duplicate the same key", () => {
    expect(vapiAdapter.dedupKey(loadFixture("eocr-clean-duplicate"))).toBe(
      vapiAdapter.dedupKey(loadFixture("eocr-clean")),
    );
  });

  it("keeps each status of a call apart", () => {
    expect(vapiAdapter.dedupKey(loadFixture("status-in-progress"))).toBe("status-update:call-clean-1:in-progress");
    expect(vapiAdapter.dedupKey(loadFixture("status-ended"))).toBe("status-update:call-clean-1:ended");
    expect(vapiAdapter.dedupKey(loadFixture("language-change"))).toBe(
      "language-change-detected:call-clean-1:bn",
    );
  });

  it("returns null for a body that is not a Vapi message", () => {
    expect(vapiAdapter.envelope({})).toBeNull();
    expect(vapiAdapter.dedupKey({ message: { type: "status-update" } })).toBeNull();
    expect(vapiAdapter.dedupKey("text")).toBeNull();
  });
});

describe("normalize", () => {
  it("maps an end-of-call report", () => {
    const fixture = loadFixture("eocr-clean");
    expect(vapiAdapter.normalize(fixture)).toEqual({
      eventType: "end-of-call-report",
      providerCallId: "call-clean-1",
      status: "ended",
      endedReason: "customer-ended-call",
      startedAt: new Date("2026-11-20T12:00:00.000Z"),
      endedAt: new Date("2026-11-20T12:02:05.000Z"),
      durationSec: 125,
      costMicros: 123_400,
      transcript: expect.stringContaining("murgir burger"),
      summary: "Customer ordered for pickup.",
      structuredData: expect.objectContaining({ confirmedTotal: 560 }),
      structuredDataSource: "analysis",
      raw: fixture,
    });
  });

  it("reads artifact.structuredOutputs by name when there is no analysis.structuredData", () => {
    const order = { lines: [{ name: "coke", quantity: 1, modifiers: ["regular"] }] };
    const payload = {
      message: {
        type: "end-of-call-report",
        call: { id: "c1" },
        artifact: {
          structuredOutputs: {
            "out-1": { name: "confirmedOrder", result: order },
            "out-2": { name: "confirmedTotal", result: 4000 },
          },
        },
      },
    };
    expect(vapiAdapter.normalize(payload)).toMatchObject({
      structuredData: { confirmedOrder: order, confirmedTotal: 4000 },
      structuredDataSource: "structured_output",
    });
  });

  it("keeps an http(s) recording URL and drops anything else", () => {
    const report = (recordingUrl: string) => ({
      message: { type: "end-of-call-report", call: { id: "c" }, artifact: { recordingUrl } },
    });
    expect(vapiAdapter.normalize(report("https://storage.vapi.ai/r.wav"))?.recordingUrl).toBe(
      "https://storage.vapi.ai/r.wav",
    );
    expect(vapiAdapter.normalize(report("javascript:alert(1)"))?.recordingUrl).toBeUndefined();
  });

  it("leaves out fields the report does not have", () => {
    const normalized = vapiAdapter.normalize({ message: { type: "end-of-call-report", call: { id: "c" } } });
    expect(normalized).toMatchObject({ providerCallId: "c", status: "ended" });
    expect(normalized?.durationSec).toBeUndefined();
    expect(normalized?.costMicros).toBeUndefined();
    expect(normalized?.structuredData).toBeUndefined();
  });

  it("maps status updates and language changes", () => {
    expect(vapiAdapter.normalize(loadFixture("status-ended"))).toMatchObject({
      eventType: "status-update",
      status: "ended",
      endedReason: "customer-ended-call",
    });
    expect(vapiAdapter.normalize(loadFixture("language-change"))).toMatchObject({
      eventType: "language-change-detected",
      detectedLanguage: "bn",
    });
  });

  it("ignores other message types", () => {
    expect(vapiAdapter.normalize(loadFixture("tool-calls-valid"))).toBeNull();
    expect(vapiAdapter.normalize({ message: { type: "transcript", call: { id: "c" } } })).toBeNull();
    expect(vapiAdapter.normalize({})).toBeNull();
  });

  it("throws on a known type with an unexpected shape, so it is not silently dropped", () => {
    const badDate = { message: { type: "end-of-call-report", call: { id: "c" }, startedAt: "noon" } };
    expect(() => vapiAdapter.normalize(badDate)).toThrow();
    const noStatus = { message: { type: "status-update", call: { id: "c" } } };
    expect(() => vapiAdapter.normalize(noStatus)).toThrow();
  });
});

describe("transcriber label", () => {
  const report = (metadata: unknown) => ({ message: { type: "end-of-call-report", call: { id: "c" }, assistant: { metadata } } });
  it("is read from the assistant metadata Vapi copies into the report", () => {
    expect(vapiAdapter.normalize(report({ app: "readback", transcriberConfig: "T2" }))?.transcriberConfig).toBe("T2");
  });
  it("is left out when missing or not a short string", () => {
    expect(vapiAdapter.normalize(report(undefined))?.transcriberConfig).toBeUndefined();
    expect(vapiAdapter.normalize(report({ transcriberConfig: 7 }))?.transcriberConfig).toBeUndefined();
    expect(vapiAdapter.normalize(report({ transcriberConfig: "x".repeat(41) }))?.transcriberConfig).toBeUndefined();
  });
});
