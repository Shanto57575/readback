import { beforeAll, describe, expect, it } from "vitest";
import { createEventProcessor } from "../../src/processing/event-processor.js";
import { createTestApp, testLogger } from "../helpers/app.js";
import { getTestPrisma } from "../helpers/db.js";
import { loadFixture } from "../helpers/vapi.js";
import { sendToVapiRoute, sendWebhook, setupVapiRestaurant, type TestConnection } from "../helpers/vapi-connection.js";

// Replays real calls captured on 2026-11-28 through the tool route and the webhook, in the order
// Vapi sent them, and checks what Readback made of each one.
const prisma = getTestPrisma();
const processor = createEventProcessor(prisma, testLogger);
const app = createTestApp(processor);
const captured = (name: string) => loadFixture(`captured/${name}`);

async function replay(connection: TestConnection, toolCalls: string[], webhooks: string[]) {
  for (const name of toolCalls) {
    await sendToVapiRoute(app, `/api/vapi/${connection.connectionId}/tools`, connection, captured(name)).expect(200);
  }
  for (const name of webhooks) await sendWebhook(app, connection, captured(name)).expect(200);
  await processor.whenIdle();
}

const callOf = (connection: TestConnection, providerCallId: string) =>
  prisma.call.findUniqueOrThrow({
    where: { restaurantId_providerCallId: { restaurantId: connection.restaurantId, providerCallId } },
    include: { findings: true, tickets: true },
  });
const codesOf = (call: Awaited<ReturnType<typeof callOf>>) => call.findings.map((f) => f.code).sort();

describe("captured English calls", () => {
  let connection: TestConnection;
  beforeAll(async () => {
    connection = (await setupVapiRestaurant(app, "captured@example.com")).connection;
  });

  it("clean order: one ticket for 560 taka and no findings", async () => {
    await replay(
      connection,
      ["en-clean-check-order", "en-clean-submit-order"],
      ["en-clean-status-in-progress", "en-clean-status-ended", "en-clean-eocr"],
    );
    const call = await callOf(connection, "01a22270-5144-7004-b69d-91c8ec29116a");
    expect(call).toMatchObject({ status: "ended", endedReason: "assistant-ended-call", costMicros: 70_000, transcriberConfig: "en" });
    expect(call.tickets.map((t) => t.total)).toEqual([56_000]);
    expect(codesOf(call)).toEqual([]);
  });

  it("changed quantity: the ticket has the final 2 burgers, not the first 3", async () => {
    await replay(connection, ["en-changed-qty-submit-order"], ["en-changed-qty-eocr"]);
    const call = await callOf(connection, "01a22272-a0d4-7660-9253-73cf11919395");
    expect(call.tickets).toHaveLength(1);
    expect(call.tickets[0]!.items).toEqual([
      expect.objectContaining({ name: "Beef Burger", quantity: 2 }),
      expect.objectContaining({ name: "French Fries", quantity: 1, modifierNames: ["Large"] }),
    ]);
    expect(call.tickets[0]!.total).toBe(71_000);
    expect(codesOf(call)).toEqual([]);
  });

  it("unknown item: pizza never reaches the ticket", async () => {
    await replay(connection, ["en-unknown-item-submit-order"], ["en-unknown-item-eocr"]);
    const call = await callOf(connection, "01a22275-2188-7004-abbd-9662b089b498");
    expect(call.tickets.map((t) => t.total)).toEqual([4_000]);
    expect(codesOf(call)).toEqual([]);
  });
});

describe("captured Bangla call (experiment T1, script S1)", () => {
  // The agent never called submit_order and read back 820 taka for a 620-taka order.
  // Before modifier aliases, "বড়" (large) was not matched and gave two false findings.
  it("flags the missing ticket and the wrong total the agent read back, and nothing else", async () => {
    const { connection } = await setupVapiRestaurant(app, "captured-bn@example.com");
    await replay(connection, [], ["bn-t1-s1-eocr"]);
    const call = await callOf(connection, "01a221b4-92b3-7004-9050-229defd43150");
    expect(call.tickets).toEqual([]);
    expect(codesOf(call)).toEqual(["PRICE_MISMATCH", "TICKET_MISSING"]);
    const price = call.findings.find((f) => f.code === "PRICE_MISMATCH");
    expect(price?.evidence).toMatchObject({ statedTotal: 82_000, computedTotal: 62_000 });
  });
});

describe("captured Bangla calls on the current agent (2026-12-01)", () => {
  // The agent mispronounced "বড় কোক" as "বট কোক" and the post-call analysis copied that into
  // confirmedOrder; it also wrote the requested Coke as "বড় কোক" with no size. Before quotes and
  // the name split, this correct call got 3 false findings, then 1.
  it("T1 S1: the check_order quote is the confirmed order, so a correct call has no findings", async () => {
    const { connection } = await setupVapiRestaurant(app, "captured-r2@example.com");
    await replay(connection, ["bn-t1-s1-r2-check-order", "bn-t1-s1-r2-submit-order"], ["bn-t1-s1-r2-eocr"]);
    const call = await callOf(connection, "01a232cb-f4c7-7000-9f5d-ef38df2d64eb");
    expect(call.tickets.map((t) => t.total)).toEqual([62_000]);
    expect(codesOf(call)).toEqual([]);
  });

  it("T2 S1: a call that really went wrong is still flagged", async () => {
    const { connection } = await setupVapiRestaurant(app, "captured-t2@example.com");
    await replay(connection, ["bn-t2-s1-check-order"], ["bn-t2-s1-eocr"]);
    const call = await callOf(connection, "01a232d1-0ec2-7000-ab3e-8a546d91220c");
    expect(call.tickets).toEqual([]);
    // The agent read back a garbled total, confirmed a burger the caller never asked for, and the
    // caller hung up before submit_order.
    expect(codesOf(call)).toEqual(["CONFIRMED_DIFFERS_FROM_REQUESTED", "PRICE_MISMATCH", "TICKET_MISSING"]);
  });
});
