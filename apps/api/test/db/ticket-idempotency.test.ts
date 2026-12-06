import { beforeAll, describe, expect, it } from "vitest";
import { createTestApp } from "../helpers/app.js";
import { getTestPrisma } from "../helpers/db.js";
import { sendToVapiRoute, setupVapiRestaurant, type TestConnection } from "../helpers/vapi-connection.js";

const prisma = getTestPrisma();
const app = createTestApp();
let connection: TestConnection;

beforeAll(async () => {
  connection = (await setupVapiRestaurant(app, "tool-retry@example.com")).connection;
});

const burgers = (quantity: number) => ({ lines: [{ name: "beef burger", quantity, modifiers: [] }] });
const submit = (callId: string, toolCallId: string, quantity: number) =>
  sendToVapiRoute(app, `/api/vapi/${connection.connectionId}/tools`, connection, {
    message: {
      type: "tool-calls",
      call: { id: callId },
      toolCallList: [{ id: toolCallId, type: "function", function: { name: "submit_order", arguments: burgers(quantity) } }],
    },
  }).expect(200);
const ticketsOf = (providerCallId: string) =>
  prisma.kitchenTicket.findMany({ where: { restaurantId: connection.restaurantId, providerCallId }, orderBy: { createdAt: "asc" } });

describe("submit_order retries", () => {
  it("a resent older tool call does not bring back the order it was replaced by", async () => {
    await submit("retry-1", "t1", 2); // 2 burgers
    await submit("retry-1", "t2", 3); // the customer changed it to 3
    const resent = await submit("retry-1", "t1", 2); // Vapi sends the first call again

    const tickets = await ticketsOf("retry-1");
    expect(tickets).toHaveLength(1);
    expect(tickets[0]).toMatchObject({ total: 84000, idempotencyKey: "retry-1:t2" });
    expect(tickets[0]!.idempotencyKeys).toEqual(["retry-1:t1", "retry-1:t2"]);
    // The agent is told about the ticket as it is now.
    expect(resent.body.results[0].result).toMatch(/Total 840 taka/);
  });

  it("a resent tool call still finds its ticket after the kitchen started it", async () => {
    await submit("retry-2", "t1", 1);
    await prisma.kitchenTicket.updateMany({ where: { providerCallId: "retry-2" }, data: { status: "preparing" } });
    await submit("retry-2", "t1", 1);
    expect(await ticketsOf("retry-2")).toHaveLength(1);
  });
});
