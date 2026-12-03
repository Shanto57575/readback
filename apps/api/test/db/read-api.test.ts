import request from "supertest";
import { beforeAll, describe, expect, it } from "vitest";
import { createEventProcessor } from "../../src/processing/event-processor.js";
import { createTestApp, TEST_WEB_ORIGIN, testLogger, type Agent } from "../helpers/app.js";
import { getTestPrisma } from "../helpers/db.js";
import { loadFixture } from "../helpers/vapi.js";
import { sendToVapiRoute, sendWebhook, setupVapiRestaurant, type TestConnection } from "../helpers/vapi-connection.js";

const processor = createEventProcessor(getTestPrisma(), testLogger);
const app = createTestApp(processor);

const patch = (agent: Agent, path: string, body: object) => agent.patch(path).set("Origin", TEST_WEB_ORIGIN).send(body);

// Restaurant A gets three calls through the real webhook and tool routes:
// call-clean-1 (tool + report, clean), call-differs-1 (report only), call-status-only (status only).
async function seedCalls(connection: TestConnection) {
  await sendToVapiRoute(app, `/api/vapi/${connection.connectionId}/tools`, connection, loadFixture("tool-calls-valid")).expect(200);
  for (const name of ["eocr-clean", "eocr-confirmed-differs"]) await sendWebhook(app, connection, loadFixture(name)).expect(200);
  const status = structuredClone(loadFixture("status-in-progress")) as { message: { call: { id: string } } };
  status.message.call.id = "call-status-only";
  await sendWebhook(app, connection, status).expect(200);
  await processor.whenIdle();
}

describe("read API", () => {
  let ownerA: Agent;
  let ownerB: Agent;

  beforeAll(async () => {
    const a = await setupVapiRestaurant(app, "read-a@example.com");
    ownerA = a.agent;
    await seedCalls(a.connection);
    ownerB = (await setupVapiRestaurant(app, "read-b@example.com")).agent;
  });

  it("lists calls newest first, with open finding counts and pages", async () => {
    const first = await ownerA.get("/api/calls?limit=2");
    expect(first.status).toBe(200);
    expect(first.body.items.map((c: { providerCallId: string }) => c.providerCallId)).toEqual(["call-status-only", "call-differs-1"]);
    expect(first.body.items[1]).toMatchObject({ status: "ended", durationSec: 125, costMicros: 123400, openFindings: 2 });
    expect(first.body.items[0]).not.toHaveProperty("raw");
    expect(first.body.nextCursor).toBe(first.body.items[1].id);

    const second = await ownerA.get(`/api/calls?limit=2&cursor=${first.body.nextCursor}`);
    expect(second.body.items.map((c: { providerCallId: string }) => c.providerCallId)).toEqual(["call-clean-1"]);
    expect(second.body.nextCursor).toBeNull();
  });

  it("shows one call with its transcript, three snapshots, findings and ticket", async () => {
    const list = await ownerA.get("/api/calls");
    const clean = list.body.items.find((c: { providerCallId: string }) => c.providerCallId === "call-clean-1");
    const res = await ownerA.get(`/api/calls/${clean.id}`);
    expect(res.status).toBe(200);
    expect(res.body).not.toHaveProperty("raw");
    expect(res.body.transcriptOriginal).toContain("murgir burger");
    expect(res.body.snapshots.confirmed).toMatchObject({ statedTotal: 56000, source: "analysis" });
    expect(res.body.snapshots.sent.items).toEqual([
      { name: "Chicken Burger", quantity: 2, modifiers: ["Extra Cheese"] },
      { name: "Coke", quantity: 1, modifiers: ["Regular"] },
    ]);
    expect(res.body.findings).toEqual([]);
    expect(res.body.tickets).toEqual([expect.objectContaining({ total: 56000, status: "new", callId: clean.id })]);
  });

  it("lists findings by review status and records a review", async () => {
    const open = await ownerA.get("/api/findings?status=open");
    expect(open.body.items.map((f: { code: string }) => f.code).sort()).toEqual([
      "CONFIRMED_DIFFERS_FROM_REQUESTED",
      "TICKET_MISSING",
    ]);
    const target = open.body.items[0];
    const res = await patch(ownerA, `/api/findings/${target.id}`, { reviewStatus: "false_positive" });
    expect(res.status).toBe(200);
    expect(res.body.finding).toMatchObject({ reviewStatus: "false_positive", reviewedAt: expect.any(String) });

    expect((await ownerA.get("/api/findings?status=open")).body.items).toHaveLength(1);
    expect((await ownerA.get("/api/findings?status=false_positive")).body.items).toHaveLength(1);
    const reopened = await patch(ownerA, `/api/findings/${target.id}`, { reviewStatus: "open" });
    expect(reopened.body.finding.reviewedAt).toBeNull();
  });

  it("pages by number with a total, and ignores the cursor then", async () => {
    const first = await ownerA.get("/api/calls?page=1&limit=2");
    expect(first.body).toMatchObject({ total: 3, page: 1, pageCount: 2 });
    expect(first.body.items.map((c: { providerCallId: string }) => c.providerCallId)).toEqual(["call-status-only", "call-differs-1"]);

    const second = await ownerA.get(`/api/calls?page=2&limit=2&cursor=${first.body.items[0].id}`);
    expect(second.body).toMatchObject({ total: 3, page: 2, pageCount: 2, nextCursor: null });
    expect(second.body.items.map((c: { providerCallId: string }) => c.providerCallId)).toEqual(["call-clean-1"]);

    expect((await ownerA.get("/api/calls?page=9&limit=2")).body).toMatchObject({ items: [], total: 3, page: 9 });
    const findings = (await ownerA.get("/api/findings?status=open&page=1&limit=1")).body;
    expect(findings).toMatchObject({ total: 2, pageCount: 2 });
    expect(findings.items).toHaveLength(1);
    expect((await ownerA.get("/api/tickets?page=1")).body).toMatchObject({ total: 1, page: 1, pageCount: 1 });
    expect((await ownerA.get("/api/calls?page=0")).status).toBe(400);
  });

  it("lists tickets and moves one along", async () => {
    const tickets = await ownerA.get("/api/tickets");
    expect(tickets.body.items).toHaveLength(1);
    const id = tickets.body.items[0].id;
    expect((await patch(ownerA, `/api/tickets/${id}`, { status: "preparing" })).body.ticket.status).toBe("preparing");
    expect((await ownerA.get("/api/tickets?status=new")).body.items).toEqual([]);
    expect((await ownerA.get("/api/tickets?status=preparing")).body.items).toHaveLength(1);
  });

  it("rejects bad queries and bodies", async () => {
    expect((await ownerA.get("/api/calls?limit=0")).status).toBe(400);
    expect((await ownerA.get("/api/calls?limit=101")).status).toBe(400);
    expect((await ownerA.get("/api/findings?status=closed")).status).toBe(400);
    const finding = (await ownerA.get("/api/findings")).body.items[0];
    expect((await patch(ownerA, `/api/findings/${finding.id}`, { reviewStatus: "maybe" })).status).toBe(400);
    const ticket = (await ownerA.get("/api/tickets")).body.items[0];
    expect((await patch(ownerA, `/api/tickets/${ticket.id}`, { status: "eaten" })).status).toBe(400);
  });

  it("keeps restaurant B out of A's calls, findings and tickets", async () => {
    for (const path of ["/api/calls", "/api/findings", "/api/tickets"]) {
      expect((await ownerB.get(path)).body).toEqual({ items: [], nextCursor: null });
      expect((await ownerB.get(`${path}?page=1`)).body).toEqual({ items: [], nextCursor: null, total: 0, page: 1, pageCount: 1 });
    }
    const call = (await ownerA.get("/api/calls")).body.items[0];
    const finding = (await ownerA.get("/api/findings")).body.items[0];
    const ticket = (await ownerA.get("/api/tickets")).body.items[0];
    expect((await ownerB.get(`/api/calls/${call.id}`)).status).toBe(404);
    expect((await patch(ownerB, `/api/findings/${finding.id}`, { reviewStatus: "confirmed_error" })).status).toBe(404);
    expect((await patch(ownerB, `/api/tickets/${ticket.id}`, { status: "done" })).status).toBe(404);
    expect((await ownerA.get("/api/tickets")).body.items[0].status).toBe("preparing");
  });

  it("needs a login, and the web app's Origin for changes", async () => {
    for (const path of ["/api/calls", "/api/findings", "/api/tickets"]) {
      expect((await request(app).get(path)).status).toBe(401);
    }
    const ticket = (await ownerA.get("/api/tickets")).body.items[0];
    const res = await ownerA.patch(`/api/tickets/${ticket.id}`).set("Origin", "https://evil.example").send({ status: "done" });
    expect(res.status).toBe(403);
  });
});
