import { beforeAll, describe, expect, it } from "vitest";
import { createEventProcessor } from "../../src/processing/event-processor.js";
import { createTestApp, testLogger, type Agent } from "../helpers/app.js";
import { seedFourCalls } from "../helpers/calls.js";
import { getTestPrisma } from "../helpers/db.js";
import { setupVapiRestaurant } from "../helpers/vapi-connection.js";

const processor = createEventProcessor(getTestPrisma(), testLogger);
const app = createTestApp(processor);
const ids = (body: { items: { providerCallId?: string; code?: string }[] }) =>
  body.items.map((item) => item.providerCallId ?? item.code).sort();

describe("list filters", () => {
  let owner: Agent;
  beforeAll(async () => {
    const a = await setupVapiRestaurant(app, "filters@example.com");
    owner = a.agent;
    await seedFourCalls(app, processor, a.connection);
  });

  it("shows finding counts by severity, the ticket status and the language on each call", async () => {
    const { items } = (await owner.get("/api/calls")).body;
    const byId = Object.fromEntries(items.map((c: { providerCallId: string }) => [c.providerCallId, c]));
    expect(byId["c1-clean"]).toMatchObject({ findingCounts: { high: 0, medium: 0, low: 0 }, ticketStatus: "new", detectedLanguage: "bn" });
    expect(byId["c2-differs"]).toMatchObject({ findingCounts: { high: 2, medium: 0, low: 0 }, openFindings: 2, ticketStatus: null });
    expect(byId["c3-changed"]).toMatchObject({ findingCounts: { high: 1, medium: 0, low: 0 }, ticketStatus: "new" });
    expect(byId["c4-status-only"]).toMatchObject({ recordingUrl: null, transcriberConfig: null });
  });

  it("filters calls by findings, language and date", async () => {
    expect(ids((await owner.get("/api/calls?hasFindings=true")).body)).toEqual(["c2-differs", "c3-changed"]);
    expect(ids((await owner.get("/api/calls?hasFindings=false")).body)).toEqual(["c1-clean", "c4-status-only"]);
    expect(ids((await owner.get("/api/calls?language=bn")).body)).toEqual(["c1-clean"]);
    const future = encodeURIComponent(new Date(Date.now() + 86_400_000).toISOString());
    expect((await owner.get(`/api/calls?from=${future}`)).body.items).toEqual([]);
    expect((await owner.get("/api/calls?hasFindings=maybe")).status).toBe(400);
  });

  it("filters findings by severity, code and date, and links each to its call", async () => {
    const all = (await owner.get("/api/findings?status=open")).body;
    expect(ids(all)).toEqual(["CONFIRMED_DIFFERS_FROM_REQUESTED", "SENT_DIFFERS_FROM_CONFIRMED", "TICKET_MISSING"]);
    expect(all.items[0].call).toEqual({
      id: expect.any(String),
      providerCallId: expect.stringMatching(/^c[23]-/),
      startedAt: "2026-11-20T12:00:00.000Z",
      createdAt: expect.any(String),
    });
    expect(ids((await owner.get("/api/findings?code=TICKET_MISSING")).body)).toEqual(["TICKET_MISSING"]);
    expect((await owner.get("/api/findings?severity=low")).body.items).toEqual([]);
    const future = encodeURIComponent(new Date(Date.now() + 86_400_000).toISOString());
    expect((await owner.get(`/api/findings?to=${future}`)).body.items).toHaveLength(3);
    expect((await owner.get(`/api/findings?from=${future}`)).body.items).toEqual([]);
    expect((await owner.get("/api/findings?code=drop table")).status).toBe(400);
  });
});
