import { beforeAll, describe, expect, it } from "vitest";
import { createEventProcessor } from "../../src/processing/event-processor.js";
import { createTestApp, testLogger } from "../helpers/app.js";
import { getTestPrisma } from "../helpers/db.js";
import { loadFixture } from "../helpers/vapi.js";
import { sendWebhook, setupVapiRestaurant, type TestConnection } from "../helpers/vapi-connection.js";

const prisma = getTestPrisma();
const processor = createEventProcessor(prisma, testLogger);
const app = createTestApp(processor);

// Sends payloads one after another and waits until they are processed.
async function deliver(connection: TestConnection, ...payloads: unknown[]) {
  for (const payload of payloads) await sendWebhook(app, connection, payload).expect(200);
  await processor.whenIdle();
}

// A copy of a fixture with another call id. Typed loosely: tests change fields on purpose.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const withCallId = (payload: Record<string, unknown>, callId: string): any => {
  const copy = structuredClone(payload) as { message: { call: { id: string } } };
  copy.message.call.id = callId;
  return copy;
};

const callOf = (connection: TestConnection, providerCallId: string) =>
  prisma.call.findUniqueOrThrow({
    where: { restaurantId_providerCallId: { restaurantId: connection.restaurantId, providerCallId } },
    include: { snapshots: { orderBy: { kind: "asc" } }, findings: true },
  });

describe("processing an end-of-call report", () => {
  let connection: TestConnection;
  beforeAll(async () => {
    connection = (await setupVapiRestaurant(app, "proc@example.com")).connection;
  });

  it("creates the call, its snapshots and findings, and marks the event processed", async () => {
    await deliver(connection, loadFixture("eocr-clean"));
    const call = await callOf(connection, "call-clean-1");
    expect(call).toMatchObject({
      status: "ended",
      endedReason: "customer-ended-call",
      durationSec: 125,
      costMicros: 123_400,
      summaryEn: "Customer ordered for pickup.",
    });
    expect(call.transcriptOriginal).toContain("murgir burger");
    expect(call.snapshots.map((s) => [s.kind, s.source, s.statedTotal])).toEqual([
      ["requested", "analysis", null],
      ["confirmed", "analysis", 56000], // "560" spoken, stored in minor units
    ]);
    // No ticket was created for this call, and the verifier says so.
    expect(call.findings.map((f) => f.code)).toEqual(["TICKET_MISSING"]);
    const event = await prisma.webhookEvent.findFirstOrThrow({ where: { connectionId: connection.connectionId } });
    expect(event).toMatchObject({ error: null, attempts: 1 });
    expect(event.processedAt).not.toBeNull();
  });

  it("gives one call and one set of findings for a duplicate report", async () => {
    await deliver(connection, loadFixture("eocr-clean-duplicate"));
    const call = await callOf(connection, "call-clean-1");
    expect(call.findings).toHaveLength(1);
    expect(await prisma.call.count({ where: { restaurantId: connection.restaurantId } })).toBe(1);
  });

  it("flags a read-back that differs from the request", async () => {
    await deliver(connection, loadFixture("eocr-confirmed-differs"));
    const call = await callOf(connection, "call-differs-1");
    expect(call.findings.map((f) => f.code).sort()).toEqual(["CONFIRMED_DIFFERS_FROM_REQUESTED", "TICKET_MISSING"]);
    const differs = call.findings.find((f) => f.code === "CONFIRMED_DIFFERS_FROM_REQUESTED");
    expect(differs?.evidence).toMatchObject({ name: "Beef Burger", requested: 2, confirmed: 1 });
  });

  it("keeps reviews when the same call is processed again (late report after reconcile)", async () => {
    const report = withCallId(loadFixture("eocr-confirmed-differs"), "call-reviewed-1");
    await deliver(connection, report);
    const before = await callOf(connection, "call-reviewed-1");
    const differs = before.findings.find((f) => f.code === "CONFIRMED_DIFFERS_FROM_REQUESTED")!;
    const reviewedAt = new Date("2026-12-06T08:00:00Z");
    await prisma.finding.update({ where: { id: differs.id }, data: { reviewStatus: "confirmed_error", reviewedAt } });

    // The same report again under another dedup key, the way reconcile stores one.
    const { id } = await prisma.webhookEvent.create({
      data: { connectionId: connection.connectionId, dedupKey: "reconcile:call-reviewed-1", type: "end-of-call-report", payload: report },
    });
    processor.enqueue(id);
    await processor.whenIdle();

    const after = await callOf(connection, "call-reviewed-1");
    expect(after.findings).toHaveLength(before.findings.length);
    const kept = after.findings.find((f) => f.code === "CONFIRMED_DIFFERS_FROM_REQUESTED");
    expect(kept).toMatchObject({ reviewStatus: "confirmed_error", reviewedAt });
    expect(after.findings.find((f) => f.code === "TICKET_MISSING")?.reviewStatus).toBe("open");
  });

  it("uses the kitchen ticket as the sent snapshot and links it to the call", async () => {
    const lines = [
      { menuItemId: "x", name: "Beef Burger", quantity: 1, modifierIds: [], modifierNames: [], unitPrice: 28000, lineTotal: 28000, matchConfidence: 1 },
    ];
    const ticket = await prisma.kitchenTicket.create({
      data: { restaurantId: connection.restaurantId, providerCallId: "call-ticket-1", items: lines, total: 28000, idempotencyKey: "call-ticket-1:t1" },
    });
    const order = { lines: [{ name: "beef burger", quantity: 2, modifiers: [] }] };
    const report = withCallId(loadFixture("eocr-clean"), "call-ticket-1");
    report.message.analysis.structuredData = { requestedOrder: order, confirmedOrder: order };
    await deliver(connection, report);

    const call = await callOf(connection, "call-ticket-1");
    expect(call.snapshots.find((s) => s.kind === "sent")).toMatchObject({ source: "tool_call" });
    expect(call.findings.map((f) => f.code)).toEqual(["SENT_DIFFERS_FROM_CONFIRMED"]);
    expect((await prisma.kitchenTicket.findUniqueOrThrow({ where: { id: ticket.id } })).callId).toBe(call.id);
  });

  it("treats a malformed extracted order as missing instead of failing", async () => {
    const report = withCallId(loadFixture("eocr-clean"), "call-bad-extraction");
    report.message.analysis.structuredData = { requestedOrder: { lines: "two burgers" } };
    await deliver(connection, report);
    const call = await callOf(connection, "call-bad-extraction");
    expect(call.snapshots).toEqual([]);
    expect(call.findings).toEqual([]);
  });
});

describe("event order and other events", () => {
  let connection: TestConnection;
  beforeAll(async () => {
    connection = (await setupVapiRestaurant(app, "order@example.com")).connection;
  });

  it("ends in the same state whether the ended status comes before or after the report", async () => {
    const report = (id: string) => withCallId(loadFixture("eocr-clean"), id);
    const ended = (id: string) => withCallId(loadFixture("status-ended"), id);
    await deliver(connection, ended("call-a"), report("call-a"));
    await deliver(connection, report("call-b"), ended("call-b"));

    const pick = ({ status, endedReason, durationSec, costMicros, findings, snapshots }: Awaited<ReturnType<typeof callOf>>) => ({
      status, endedReason, durationSec, costMicros,
      findings: findings.map((f) => f.code),
      snapshots: snapshots.map((s) => s.kind),
    });
    expect(pick(await callOf(connection, "call-a"))).toEqual(pick(await callOf(connection, "call-b")));
  });

  it("never moves a status backwards", async () => {
    await deliver(connection, withCallId(loadFixture("status-ended"), "call-c"));
    await deliver(connection, withCallId(loadFixture("status-in-progress"), "call-c"));
    expect((await callOf(connection, "call-c")).status).toBe("ended");
  });

  it("stores the detected language", async () => {
    await deliver(connection, withCallId(loadFixture("language-change"), "call-a"));
    expect((await callOf(connection, "call-a")).detectedLanguage).toBe("bn");
  });

  it("keeps restaurants apart when two use the same provider call id", async () => {
    const other = (await setupVapiRestaurant(app, "order-b@example.com")).connection;
    await deliver(other, withCallId(loadFixture("status-in-progress"), "call-a"));
    expect((await callOf(other, "call-a")).status).toBe("in-progress");
    expect((await callOf(connection, "call-a")).status).toBe("ended");
  });
});

describe("processing failures", () => {
  it("keeps the error on the event, and a retry succeeds after the fix", async () => {
    const { connection } = await setupVapiRestaurant(app, "fail@example.com");
    const broken = withCallId(loadFixture("eocr-clean"), "call-broken");
    broken.message.startedAt = "not a date";
    await deliver(connection, broken);

    const event = await prisma.webhookEvent.findFirstOrThrow({ where: { connectionId: connection.connectionId } });
    expect(event).toMatchObject({ processedAt: null, attempts: 1 });
    expect(event.error).toMatch(/startedAt/);
    expect(await prisma.call.count({ where: { restaurantId: connection.restaurantId } })).toBe(0);

    broken.message.startedAt = "2026-11-20T12:00:00.000Z";
    await prisma.webhookEvent.update({ where: { id: event.id }, data: { payload: broken } });
    expect(await processor.retryPending()).toBeGreaterThanOrEqual(1);
    await processor.whenIdle();

    const fixed = await prisma.webhookEvent.findUniqueOrThrow({ where: { id: event.id } });
    expect(fixed).toMatchObject({ error: null, attempts: 2 });
    expect(fixed.processedAt).not.toBeNull();
    expect((await callOf(connection, "call-broken")).status).toBe("ended");
  });

  it("stops retrying after 5 attempts", async () => {
    await prisma.webhookEvent.updateMany({ where: { processedAt: null }, data: { attempts: 5 } });
    expect(await processor.retryPending()).toBe(0);
  });
});
