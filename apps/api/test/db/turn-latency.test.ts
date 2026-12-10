import { pino } from "pino";
import { beforeAll, describe, expect, it } from "vitest";
import { createEventProcessor } from "../../src/processing/event-processor.js";
import { createTestApp, testLogger } from "../helpers/app.js";
import { getTestPrisma } from "../helpers/db.js";
import { loadFixture } from "../helpers/vapi.js";
import { sendToVapiRoute, sendWebhook, setupVapiRestaurant, type TestConnection } from "../helpers/vapi-connection.js";

// Per-turn latency from a real captured report, end to end: webhook -> Call.turnLatencies ->
// GET /api/calls/:id. Plus the timing log line of each tool call.
const prisma = getTestPrisma();
const processor = createEventProcessor(prisma, testLogger);
const app = createTestApp(processor);
const CLEAN_CALL_ID = "01a22270-5144-7004-b69d-91c8ec29116a"; // en-clean-eocr: 3 turns

describe("turn latency of a captured call", () => {
  let connection: TestConnection;
  let agent: Awaited<ReturnType<typeof setupVapiRestaurant>>["agent"];
  beforeAll(async () => {
    ({ agent, connection } = await setupVapiRestaurant(app, "latency@example.com"));
    await sendWebhook(app, connection, loadFixture("captured/en-clean-eocr")).expect(200);
    await processor.whenIdle();
  });

  it("stores one entry per turn on the call", async () => {
    const call = await prisma.call.findUniqueOrThrow({
      where: { restaurantId_providerCallId: { restaurantId: connection.restaurantId, providerCallId: CLEAN_CALL_ID } },
    });
    expect((call.turnLatencies as { turn: number }[]).map((turn) => turn.turn)).toEqual([1, 2, 3]);
  });

  it("returns the turns with p50 and p95 on the call detail, not on the list", async () => {
    const list = await agent.get("/api/calls").expect(200);
    const summary = list.body.items[0];
    expect(summary).not.toHaveProperty("latency");
    expect(summary).not.toHaveProperty("turnLatencies");

    const detail = await agent.get(`/api/calls/${summary.id}`).expect(200);
    expect(detail.body.latency.turns.map((turn: { turn: number }) => turn.turn)).toEqual([1, 2, 3]);
    // Turns 2 and 3 have model and voice unmeasured, so LLM and TTS come from turn 1 only.
    expect(detail.body.latency.p50).toEqual({ sttMs: 450, llmMs: 646, ttsMs: 698, endpointingMs: 433, totalMs: 2255 });
    expect(detail.body.latency.p95).toEqual({ sttMs: 573, llmMs: 646, ttsMs: 698, endpointingMs: 460, totalMs: 3046 });
  });

  it("gives latency null for a call whose report had no metrics", async () => {
    await sendWebhook(app, connection, loadFixture("eocr-clean")).expect(200);
    await processor.whenIdle();
    const call = await prisma.call.findUniqueOrThrow({
      where: { restaurantId_providerCallId: { restaurantId: connection.restaurantId, providerCallId: "call-clean-1" } },
    });
    const detail = await agent.get(`/api/calls/${call.id}`).expect(200);
    expect(detail.body.latency).toBeNull();
  });
});

describe("tool call timing", () => {
  it("logs tool, call id, duration and outcome for every tool call", async () => {
    const lines: Record<string, unknown>[] = [];
    const logger = pino({ level: "info" }, { write: (line: string) => lines.push(JSON.parse(line) as Record<string, unknown>) });
    const loggingApp = createTestApp(processor, { logger });
    const { connection } = await setupVapiRestaurant(loggingApp, "tool-timing@example.com");

    await sendToVapiRoute(loggingApp, `/api/vapi/${connection.connectionId}/tools`, connection, loadFixture("captured/en-clean-check-order")).expect(200);

    const timing = lines.filter((line) => line.msg === "tool call answered");
    expect(timing).toHaveLength(1);
    expect(timing[0]).toMatchObject({ tool: "check_order", providerCallId: CLEAN_CALL_ID, ok: true });
    expect(timing[0]!.ms).toEqual(expect.any(Number));
    expect(typeof timing[0]!.toolCallId).toBe("string");
  });
});
