import { beforeAll, describe, expect, it, vi } from "vitest";
import { createEventProcessor } from "../../src/processing/event-processor.js";
import { reconcileCalls, reportFromCall, type VapiCall } from "../../src/processing/reconcile.js";
import { createTestApp, testLogger } from "../helpers/app.js";
import { messageFor } from "../helpers/calls.js";
import { getTestPrisma } from "../helpers/db.js";
import { sendWebhook, setupVapiRestaurant, type TestConnection } from "../helpers/vapi-connection.js";

const prisma = getTestPrisma();
const processor = createEventProcessor(prisma, testLogger);
const app = createTestApp(processor);
const NOW = new Date("2026-11-28T12:00:00Z");

// A Call object as GET /call returns it (same fields as the report).
function vapiCall(id: string, status = "ended"): VapiCall {
  const { message } = messageFor("eocr-clean", id);
  return { id, status, endedReason: message.endedReason, startedAt: message.startedAt, endedAt: message.endedAt, cost: message.cost, artifact: message.artifact, analysis: message.analysis };
}

describe("reconciliation", () => {
  let connection: TestConnection;
  const listCalls = vi.fn(async (_assistantId: string, _after: Date) => [vapiCall("lost-1"), vapiCall("delivered-1"), vapiCall("live-1", "in-progress")]);
  const run = () => reconcileCalls({ prisma, processor, logger: testLogger, listCalls, now: NOW });

  beforeAll(async () => {
    connection = (await setupVapiRestaurant(app, "reconcile@example.com")).connection;
    await prisma.providerConnection.update({ where: { id: connection.connectionId }, data: { assistantId: "asst-reconcile" } });
    await sendWebhook(app, connection, messageFor("eocr-clean", "delivered-1")).expect(200);
    await processor.whenIdle();
  });

  const callOf = (providerCallId: string) =>
    prisma.call.findUnique({
      where: { restaurantId_providerCallId: { restaurantId: connection.restaurantId, providerCallId } },
      include: { snapshots: true },
    });

  it("recovers an ended call whose report never arrived, through the normal pipeline", async () => {
    const recovered = await run();
    await processor.whenIdle();

    expect(listCalls).toHaveBeenCalledWith("asst-reconcile", new Date("2026-11-25T12:00:00Z"));
    expect(recovered).toBe(1);
    const call = await callOf("lost-1");
    expect(call).toMatchObject({ status: "ended", costMicros: 123_400, summaryEn: expect.any(String) });
    expect(call!.snapshots.map((s) => s.kind).sort()).toEqual(["confirmed", "requested"]);
    const event = await prisma.webhookEvent.findFirstOrThrow({ where: { dedupKey: "reconcile:lost-1" } });
    expect(event.processedAt).not.toBeNull();
  });

  it("skips delivered and unfinished calls, and never recovers a call twice", async () => {
    expect(await run()).toBe(0);
    expect(await callOf("live-1")).toBeNull();
    expect(await prisma.webhookEvent.count({ where: { dedupKey: { startsWith: "reconcile:" }, connectionId: connection.connectionId } })).toBe(1);
  });

  it("only asks about connections that have an assistant", async () => {
    await setupVapiRestaurant(app, "reconcile-none@example.com");
    listCalls.mockClear();
    await run();
    expect(listCalls.mock.calls.map(([assistantId]) => assistantId)).not.toContain(null);
  });
});

describe("reportFromCall", () => {
  it("builds a report the adapter accepts, without undefined fields", () => {
    const report = reportFromCall({ id: "c1", status: "ended", cost: 0.5 }) as { message: Record<string, unknown> };
    expect(report).toEqual({ message: { type: "end-of-call-report", call: { id: "c1" }, cost: 0.5 }, reconciled: true });
  });
});
