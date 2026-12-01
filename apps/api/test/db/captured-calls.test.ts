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
  // Known false positives on this call: modifiers have no aliases, so "বড়" (large) is not
  // matched and gives INVALID_MODIFIER + MISSING_REQUIRED_MODIFIER (docs/experiment/results.md).
  it("flags the missing ticket and the wrong total the agent read back", async () => {
    const { connection } = await setupVapiRestaurant(app, "captured-bn@example.com");
    await replay(connection, [], ["bn-t1-s1-eocr"]);
    const call = await callOf(connection, "01a221b4-92b3-7004-9050-229defd43150");
    expect(call.tickets).toEqual([]);
    expect(codesOf(call)).toEqual(["INVALID_MODIFIER", "MISSING_REQUIRED_MODIFIER", "PRICE_MISMATCH", "TICKET_MISSING"]);
    const price = call.findings.find((f) => f.code === "PRICE_MISMATCH");
    expect(price?.evidence).toMatchObject({ statedTotal: 82_000 });
  });
});
