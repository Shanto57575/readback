import { beforeAll, describe, expect, it, vi } from "vitest";
import { createEventProcessor } from "../../src/processing/event-processor.js";
import { vapiRecordingLink } from "../../src/vapi/recording.js";
import { createTestApp, testLogger, type Agent } from "../helpers/app.js";
import { messageFor } from "../helpers/calls.js";
import { getTestPrisma } from "../helpers/db.js";
import { sendWebhook, setupVapiRestaurant } from "../helpers/vapi-connection.js";

const processor = createEventProcessor(getTestPrisma(), testLogger);
const recordingLink = vi.fn(async (providerCallId: string, _assistantId: string) =>
  providerCallId === "rec-1" ? `https://storage.example/rec-1.wav?X-Amz-Signature=abc` : null,
);
const app = createTestApp(processor, { recordingLink });

function reportWithRecording(callId: string) {
  const payload = messageFor("eocr-clean", callId);
  payload.message.artifact = { ...payload.message.artifact, recordingUrl: "https://bucket.r2.cloudflarestorage.com/private.wav" };
  return payload;
}

describe("call recordings", () => {
  let owner: Agent;
  let other: Agent;
  let callId: string;

  beforeAll(async () => {
    const a = await setupVapiRestaurant(app, "rec-a@example.com");
    await getTestPrisma().providerConnection.update({ where: { id: a.connection.connectionId }, data: { assistantId: "asst-a" } });
    owner = a.agent;
    other = (await setupVapiRestaurant(app, "rec-b@example.com")).agent;
    await sendWebhook(app, a.connection, reportWithRecording("rec-1")).expect(200);
    await sendWebhook(app, a.connection, reportWithRecording("rec-gone")).expect(200);
    await processor.whenIdle();
    callId = (await owner.get("/api/calls")).body.items.find((c: { providerCallId: string }) => c.providerCallId === "rec-1").id;
  });

  it("points the player at our own endpoint, never at Vapi's private URL", async () => {
    const detail = (await owner.get(`/api/calls/${callId}`)).body;
    expect(detail.recordingUrl).toBe(`/api/calls/${callId}/recording`);
  });

  it("redirects to a fresh short-lived link", async () => {
    const res = await owner.get(`/api/calls/${callId}/recording`);
    expect(res.status).toBe(302);
    expect(res.headers.location).toBe("https://storage.example/rec-1.wav?X-Amz-Signature=abc");
    expect(res.headers["cache-control"]).toBe("no-store");
    expect(recordingLink).toHaveBeenCalledWith("rec-1", "asst-a");
  });

  it("answers 404 when Vapi has no recording, and for another restaurant's call", async () => {
    const gone = (await owner.get("/api/calls")).body.items.find((c: { providerCallId: string }) => c.providerCallId === "rec-gone").id;
    expect((await owner.get(`/api/calls/${gone}/recording`)).status).toBe(404);
    recordingLink.mockClear();
    expect((await other.get(`/api/calls/${callId}/recording`)).status).toBe(404);
    expect(recordingLink).not.toHaveBeenCalled();
  });
});

describe("vapiRecordingLink", () => {
  // GET /call/:id answers with the call's assistant; the recording endpoint redirects.
  const vapi = (assistantId: string, recording: Response) =>
    vi.fn(async (url: string) => (url.endsWith("/mono-recording") ? recording : Response.json({ id: "call-1", assistantId })));

  it("checks the call is the assistant's, then returns Vapi's redirect", async () => {
    const fetchImpl = vapi("asst-a", new Response(null, { status: 302, headers: { location: "https://signed.example/a.wav" } }));
    await expect(vapiRecordingLink("pk", fetchImpl)("call-1", "asst-a")).resolves.toBe("https://signed.example/a.wav");
    expect(fetchImpl).toHaveBeenCalledWith("https://api.vapi.ai/call/call-1", { headers: { Authorization: "Bearer pk" } });
    expect(fetchImpl).toHaveBeenCalledWith("https://api.vapi.ai/call/call-1/mono-recording", {
      headers: { Authorization: "Bearer pk" },
      redirect: "manual",
    });
  });

  it("refuses another assistant's call (a forged report naming a stranger's call id)", async () => {
    const fetchImpl = vapi("asst-other", new Response(null, { status: 302, headers: { location: "https://signed.example/x.wav" } }));
    await expect(vapiRecordingLink("pk", fetchImpl)("call-1", "asst-a")).resolves.toBeNull();
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it("returns null for a missing call or recording and throws on anything else", async () => {
    await expect(vapiRecordingLink("pk", async () => new Response(null, { status: 404 }))("c", "a")).resolves.toBeNull();
    await expect(vapiRecordingLink("pk", vapi("a", new Response(null, { status: 404 })))("c", "a")).resolves.toBeNull();
    await expect(vapiRecordingLink("pk", vapi("a", new Response(null, { status: 401 })))("c", "a")).rejects.toThrow("401");
  });
});
