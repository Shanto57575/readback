import request from "supertest";
import { beforeAll, describe, expect, it } from "vitest";
import { createEventProcessor } from "../../src/processing/event-processor.js";
import { createTestApp, testLogger } from "../helpers/app.js";
import { getTestPrisma } from "../helpers/db.js";
import { loadFixture } from "../helpers/vapi.js";
import { sendToVapiRoute, sendWebhook, setupVapiRestaurant, type TestConnection } from "../helpers/vapi-connection.js";

const prisma = getTestPrisma();
const processor = createEventProcessor(prisma, testLogger);
const app = createTestApp(processor);

const toolPath = (connection: TestConnection) => `/api/vapi/${connection.connectionId}/tools`;
const callTool = (connection: TestConnection, payload: unknown) => sendToVapiRoute(app, toolPath(connection), connection, payload);

type Line = { name: string; quantity: number; modifiers: string[] };
const toolCall = (callId: string, toolCallId: string, args: unknown, name = "submit_order") => ({
  message: { type: "tool-calls", call: { id: callId }, toolCallList: [{ id: toolCallId, type: "function", function: { name, arguments: args } }] },
});
const ticketsOf = (connection: TestConnection) =>
  prisma.kitchenTicket.findMany({ where: { restaurantId: connection.restaurantId }, orderBy: { createdAt: "asc" } });

describe("submit_order tool", () => {
  let connection: TestConnection;
  beforeAll(async () => {
    connection = (await setupVapiRestaurant(app, "tool@example.com")).connection;
  });

  it("creates one ticket for a valid order and answers in the exact Vapi format", async () => {
    const started = Date.now();
    const res = await callTool(connection, loadFixture("tool-calls-valid"));
    expect(Date.now() - started).toBeLessThan(2000);
    expect(res.status).toBe(200);

    const [ticket] = await ticketsOf(connection);
    expect(res.body).toEqual({
      results: [{ toolCallId: "toolcall-clean-1", result: `Order submitted. Total 560 taka. Ticket #${ticket!.id.replace(/-/g, "").slice(-6).toUpperCase()}.` }],
    });
    expect(ticket).toMatchObject({ providerCallId: "call-clean-1", idempotencyKey: "call-clean-1:toolcall-clean-1", total: 56000, status: "new" });
    expect(ticket!.items).toEqual([
      expect.objectContaining({ name: "Chicken Burger", quantity: 2, modifierNames: ["Extra Cheese"], unitPrice: 26000, lineTotal: 52000 }),
      expect.objectContaining({ name: "Coke", quantity: 1, modifierNames: ["Regular"], lineTotal: 4000 }),
    ]);
  });

  it("returns the same answer and no second ticket when the tool call is replayed", async () => {
    const first = await ticketsOf(connection);
    const res = await callTool(connection, loadFixture("tool-calls-valid"));
    expect(res.body.results[0].result).toContain(`Ticket #${first[0]!.id.replace(/-/g, "").slice(-6).toUpperCase()}`);
    expect(await ticketsOf(connection)).toHaveLength(1);
  });

  it("refuses an invalid order with a correction and creates no ticket", async () => {
    const res = await callTool(connection, loadFixture("tool-calls-invalid"));
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      results: [{
        toolCallId: "toolcall-invalid-1",
        result: "Not submitted. 'pizza' is not on the menu. Coke needs a size: Regular or Large. Please fix the order with the customer and try again.",
      }],
    });
    expect(await prisma.kitchenTicket.count({ where: { providerCallId: "call-invalid-1" } })).toBe(0);
  });

  it("accepts arguments sent as a JSON string", async () => {
    const args = JSON.stringify({ lines: [{ name: "pani", quantity: 1, modifiers: ["large"] }] });
    const res = await callTool(connection, toolCall("call-string-args", "t-1", args));
    expect(res.body.results[0].result).toMatch(/^Order submitted\. Total 40 taka\./);
  });

  it("answers with an error result for bad arguments, an empty order or an unknown tool", async () => {
    const bad = await callTool(connection, toolCall("c", "t-bad", "{not json"));
    expect(bad.body.results[0]).toEqual({ toolCallId: "t-bad", error: expect.stringContaining("Invalid order") });
    const empty = await callTool(connection, toolCall("c", "t-empty", { lines: [] }));
    expect(empty.body.results[0].result).toBe("Not submitted. The order is empty.");
    const unknown = await callTool(connection, toolCall("c", "t-x", {}, "transfer_call"));
    expect(unknown.status).toBe(200);
    expect(unknown.body.results[0]).toEqual({ toolCallId: "t-x", error: "Unknown tool: transfer_call" });
  });

  it("answers every tool call in one request", async () => {
    const payload = toolCall("call-multi", "t-a", { lines: [{ name: "beef burger", quantity: 1, modifiers: [] }] });
    payload.message.toolCallList.push({ id: "t-b", type: "function", function: { name: "lookup", arguments: {} } });
    const res = await callTool(connection, payload);
    expect(res.body.results.map((r: { toolCallId: string }) => r.toolCallId)).toEqual(["t-a", "t-b"]);
  });

  it("rejects bad auth and bodies that are not tool calls", async () => {
    expect((await callTool({ ...connection, secret: "wrong" }, loadFixture("tool-calls-valid"))).status).toBe(401);
    expect((await callTool({ ...connection, connectionId: "missing" }, loadFixture("tool-calls-valid"))).status).toBe(404);
    expect((await callTool(connection, loadFixture("status-ended"))).status).toBe(400);
    const noOrigin = await request(app).post(toolPath(connection)).set("authorization", `Bearer ${connection.secret}`)
      .set("content-type", "application/json").send(JSON.stringify(loadFixture("tool-calls-valid")));
    expect(noOrigin.status).toBe(200); // server-to-server: no Origin header needed
  });

  it("only ever writes into the connection's own restaurant", async () => {
    const other = (await setupVapiRestaurant(app, "tool-b@example.com")).connection;
    expect((await callTool({ ...other, secret: connection.secret }, loadFixture("tool-calls-valid"))).status).toBe(401);
    // Same call id and tool call id as restaurant A's ticket: still a new ticket, in B only.
    const coke = { lines: [{ name: "coke", quantity: 1, modifiers: ["regular"] }] };
    await callTool(other, toolCall("call-clean-1", "toolcall-clean-1", coke)).expect(200);
    expect(await ticketsOf(other)).toHaveLength(1);
    expect((await ticketsOf(connection)).every((t) => t.restaurantId === connection.restaurantId)).toBe(true);
  });
});

describe("the customer changes the order during the call", () => {
  let connection: TestConnection;
  beforeAll(async () => {
    connection = (await setupVapiRestaurant(app, "tool-change@example.com")).connection;
  });
  const burgers = (quantity: number) => ({ lines: [{ name: "beef burger", quantity, modifiers: [] }] });

  it("replaces the call's ticket while the kitchen has not started it", async () => {
    await callTool(connection, toolCall("change-1", "t1", burgers(2))).expect(200);
    const res = await callTool(connection, toolCall("change-1", "t2", burgers(3))).expect(200);

    const tickets = await ticketsOf(connection);
    expect(tickets).toHaveLength(1);
    expect(tickets[0]).toMatchObject({ total: 84000, idempotencyKey: "change-1:t2", status: "new" });
    expect(res.body.results[0].result).toMatch(/^Order updated\. Total 840 taka\. Ticket #/);
  });

  it("leaves a ticket the kitchen started alone and opens a new one", async () => {
    const [started] = await ticketsOf(connection);
    await prisma.kitchenTicket.update({ where: { id: started!.id }, data: { status: "preparing" } });
    await callTool(connection, toolCall("change-1", "t3", burgers(1))).expect(200);

    const tickets = await ticketsOf(connection);
    expect(tickets.map((t) => [t.status, t.total])).toEqual([
      ["preparing", 84000],
      ["new", 28000],
    ]);
  });

  it("never touches another call's ticket", async () => {
    await callTool(connection, toolCall("change-2", "t1", burgers(1))).expect(200);
    expect(await ticketsOf(connection)).toHaveLength(3);
  });
});

describe("tool call then end-of-call report", () => {
  let connection: TestConnection;
  beforeAll(async () => {
    connection = (await setupVapiRestaurant(app, "e2e@example.com")).connection;
  });

  const report = (callId: string, confirmed: Line[], confirmedTotal: number) => {
    const payload = structuredClone(loadFixture("eocr-clean")) as { message: { call: { id: string }; analysis: { structuredData: unknown } } };
    payload.message.call.id = callId;
    payload.message.analysis.structuredData = { requestedOrder: { lines: confirmed }, confirmedOrder: { lines: confirmed }, confirmedTotal };
    return payload;
  };
  const findingsOf = async (callId: string) => {
    const call = await prisma.call.findUniqueOrThrow({
      where: { restaurantId_providerCallId: { restaurantId: connection.restaurantId, providerCallId: callId } },
      include: { findings: true, snapshots: true, tickets: true },
    });
    return call;
  };
  const burgers = (quantity: number): Line[] => [{ name: "beef burger", quantity, modifiers: [] }];

  it("gives no findings when the ticket matches the read-back", async () => {
    await callTool(connection, toolCall("call-e2e-ok", "t-1", { lines: burgers(2) })).expect(200);
    await sendWebhook(app, connection, report("call-e2e-ok", burgers(2), 560)).expect(200);
    await processor.whenIdle();
    const call = await findingsOf("call-e2e-ok");
    expect(call.findings).toEqual([]);
    expect(call.snapshots.map((s) => s.kind).sort()).toEqual(["confirmed", "requested", "sent"]);
    expect(call.tickets).toHaveLength(1);
  });

  it("flags SENT_DIFFERS_FROM_CONFIRMED when the quantity changed after submit", async () => {
    await callTool(connection, toolCall("call-e2e-changed", "t-1", { lines: burgers(2) })).expect(200);
    await sendWebhook(app, connection, report("call-e2e-changed", burgers(3), 840)).expect(200);
    await processor.whenIdle();
    const call = await findingsOf("call-e2e-changed");
    expect(call.findings.map((f) => f.code)).toEqual(["SENT_DIFFERS_FROM_CONFIRMED"]);
    expect(call.findings[0]?.evidence).toMatchObject({ confirmed: 3, sent: 2 });
  });
});

describe("check_order tool", () => {
  let connection: TestConnection;
  beforeAll(async () => {
    connection = (await setupVapiRestaurant(app, "tool-check@example.com")).connection;
  });
  const check = (args: unknown, toolCallId = "q1") => callTool(connection, toolCall("check-1", toolCallId, args, "check_order"));

  it("answers with the order in menu names and the exact total, and creates no ticket", async () => {
    // The live call where the agent said 730 taka for this order (it costs 830).
    const order = {
      lines: [
        { name: "beef burger", quantity: 2, modifiers: ["extra cheese"] },
        { name: "coke", quantity: 1, modifiers: ["regular"] },
        { name: "fries", quantity: 1, modifiers: ["large"] },
      ],
    };
    const res = await check(order).expect(200);
    expect(res.body).toEqual({
      results: [
        {
          toolCallId: "q1",
          result:
            "Valid. Order: 2 Beef Burger (Extra Cheese); 1 Coke (Regular); 1 French Fries (Large). Total 830 taka. Read back exactly these items and this total.",
        },
      ],
    });
    expect(await ticketsOf(connection)).toHaveLength(0);
  });

  it("saves one quote per valid tool call, even when Vapi sends it twice", async () => {
    const order = { lines: [{ name: "coke", quantity: 2, modifiers: ["large"] }] };
    await check(order, "saved-1").expect(200);
    await check(order, "saved-1").expect(200);
    const quotes = await prisma.orderQuote.findMany({ where: { restaurantId: connection.restaurantId, toolCallId: "saved-1" } });
    expect(quotes).toHaveLength(1);
    expect(quotes[0]).toMatchObject({ providerCallId: "check-1", total: 12000 });
    expect(quotes[0]!.items).toEqual([expect.objectContaining({ name: "Coke", quantity: 2, modifierNames: ["Large"] })]);
  });

  it("explains what to fix, like submit_order, without creating anything", async () => {
    const res = await check({ lines: [{ name: "pizza", quantity: 1, modifiers: [] }, { name: "coke", quantity: 1, modifiers: [] }] }).expect(200);
    expect(res.body.results[0].result).toBe(
      "Not valid yet. 'pizza' is not on the menu. Coke needs a size: Regular or Large. Please fix the order with the customer and try again.",
    );
    expect((await check({ lines: [] }, "q2")).body.results[0].result).toBe("Not valid yet. The order is empty.");
    expect((await check("not json", "q3")).body.results[0]).toHaveProperty("error");
    expect(await ticketsOf(connection)).toHaveLength(0);
    const invalidIds = ["q1", "q2", "q3"].map((id) => ({ toolCallId: id }));
    expect(await prisma.orderQuote.count({ where: { restaurantId: connection.restaurantId, OR: invalidIds } })).toBe(1);
  });
});
