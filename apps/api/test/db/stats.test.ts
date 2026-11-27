import request from "supertest";
import { beforeAll, describe, expect, it } from "vitest";
import { createEventProcessor } from "../../src/processing/event-processor.js";
import { createTestApp, TEST_WEB_ORIGIN, testLogger, type Agent } from "../helpers/app.js";
import { seedFourCalls } from "../helpers/calls.js";
import { getTestPrisma } from "../helpers/db.js";
import { setupVapiRestaurant } from "../helpers/vapi-connection.js";

const processor = createEventProcessor(getTestPrisma(), testLogger);
const app = createTestApp(processor);

describe("GET /api/stats", () => {
  let ownerA: Agent;
  let ownerB: Agent;

  beforeAll(async () => {
    const a = await setupVapiRestaurant(app, "stats-a@example.com");
    ownerA = a.agent;
    await seedFourCalls(app, processor, a.connection);
    ownerB = (await setupVapiRestaurant(app, "stats-b@example.com")).agent;
  });

  it("summarises the restaurant's calls", async () => {
    const res = await ownerA.get("/api/stats");
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      totalCalls: 4,
      ordersSubmitted: 2,
      highSeverityCallRate: 0.5, // c2 and c3
      topCodes: [
        { code: "CONFIRMED_DIFFERS_FROM_REQUESTED", count: 1 },
        { code: "SENT_DIFFERS_FROM_CONFIRMED", count: 1 },
        { code: "TICKET_MISSING", count: 1 },
      ],
      reviewed: 0,
      realErrors: 0,
      falsePositiveRate: null,
      // c2: no ticket, read-back total 280 BDT; c3: ticket total 560 BDT.
      valueAtRisk: 28000 + 56000,
      currency: "BDT",
    });
  });

  it("updates the false-positive rate when findings are reviewed", async () => {
    const findings = (await ownerA.get("/api/findings")).body.items as { id: string }[];
    const review = (id: string, reviewStatus: string) =>
      ownerA.patch(`/api/findings/${id}`).set("Origin", TEST_WEB_ORIGIN).send({ reviewStatus }).expect(200);
    await review(findings[0]!.id, "false_positive");
    await review(findings[1]!.id, "confirmed_error");

    const res = await ownerA.get("/api/stats");
    expect(res.body).toMatchObject({ reviewed: 2, realErrors: 1, falsePositiveRate: 0.5 });
  });

  it("only counts calls inside the date range", async () => {
    const future = new Date(Date.now() + 86_400_000).toISOString();
    const res = await ownerA.get(`/api/stats?from=${encodeURIComponent(future)}`);
    expect(res.body).toMatchObject({ totalCalls: 0, ordersSubmitted: 0, highSeverityCallRate: 0, topCodes: [], valueAtRisk: 0 });
    const past = new Date(Date.now() - 86_400_000).toISOString();
    expect((await ownerA.get(`/api/stats?from=${encodeURIComponent(past)}`)).body.totalCalls).toBe(4);
  });

  it("rejects a bad range", async () => {
    const later = encodeURIComponent(new Date(Date.now() + 1000).toISOString());
    const earlier = encodeURIComponent(new Date().toISOString());
    expect((await ownerA.get(`/api/stats?from=${later}&to=${earlier}`)).status).toBe(400);
    expect((await ownerA.get("/api/stats?from=yesterday")).status).toBe(400);
  });

  it("never mixes restaurants", async () => {
    expect((await ownerB.get("/api/stats")).body).toMatchObject({ totalCalls: 0, ordersSubmitted: 0, reviewed: 0, valueAtRisk: 0 });
    expect((await ownerA.get("/api/stats")).body.totalCalls).toBe(4);
  });

  it("needs a login", async () => {
    expect((await request(app).get("/api/stats")).status).toBe(401);
  });
});
