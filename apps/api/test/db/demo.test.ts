import request from "supertest";
import { beforeAll, describe, expect, it } from "vitest";
import { DEMO_SCENARIOS } from "../../src/demo/scenarios.js";
import { createEventProcessor } from "../../src/processing/event-processor.js";
import { createTestApp, TEST_WEB_ORIGIN, testLogger, type Agent } from "../helpers/app.js";
import { getTestPrisma } from "../helpers/db.js";
import { setupVapiRestaurant } from "../helpers/vapi-connection.js";

const prisma = getTestPrisma();
const demoApp = createTestApp(createEventProcessor(prisma, testLogger), { demo: true });
const plainApp = createTestApp();

// What each scenario must produce after going through the real tool + webhook pipeline.
const EXPECTED: Record<string, string[]> = {
  "clean-english": [],
  "clean-banglish": [],
  "clean-bangla": [],
  "quantity-changed": ["SENT_DIFFERS_FROM_CONFIRMED"],
  "wrong-read-back": ["CONFIRMED_DIFFERS_FROM_REQUESTED", "CONFIRMED_DIFFERS_FROM_REQUESTED"],
  "forgot-to-submit": ["TICKET_MISSING"],
  "declined-pizza": [],
  "wrong-total": ["PRICE_MISMATCH"],
  "fixed-during-call": [],
  "unsure-match": ["LOW_MATCH_CONFIDENCE"],
  "no-read-back": ["NO_READBACK"],
};

const simulate = (agent: Agent, scenario?: string) =>
  agent.post("/api/demo/simulate").set("Origin", TEST_WEB_ORIGIN).send(scenario ? { scenario } : {});

describe("demo mode off", () => {
  it("hides the button and refuses to simulate", async () => {
    const { agent } = await setupVapiRestaurant(plainApp, "demo-off@example.com");
    expect((await agent.get("/api/demo")).body).toEqual({ enabled: false, scenarios: [] });
    expect((await simulate(agent)).status).toBe(404);
  });
});

describe("demo mode on", () => {
  let owner: Agent;
  let restaurantId: string;

  beforeAll(async () => {
    const setup = await setupVapiRestaurant(demoApp, "demo-on@example.com");
    owner = setup.agent;
    restaurantId = setup.connection.restaurantId;
  });

  it("lists the scenarios", async () => {
    const res = await owner.get("/api/demo");
    expect(res.body.enabled).toBe(true);
    expect(res.body.scenarios.map((s: { id: string }) => s.id).sort()).toEqual(Object.keys(EXPECTED).sort());
  });

  it("covers every scenario in the test table", () => {
    expect(DEMO_SCENARIOS.map((s) => s.id).sort()).toEqual(Object.keys(EXPECTED).sort());
  });

  it.each(Object.entries(EXPECTED))("%s produces the expected findings", async (scenario, codes) => {
    const res = await simulate(owner, scenario);
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ callId: expect.any(String), scenario: { id: scenario } });

    const call = await prisma.call.findFirstOrThrow({
      where: { id: res.body.callId, restaurantId },
      include: { findings: true, snapshots: true, tickets: true },
    });
    expect(call.status).toBe("ended");
    expect(call.findings.map((f) => f.code).sort()).toEqual([...codes].sort());
  }, 60_000);

  it("created a ticket only for valid submissions", async () => {
    const fixed = await prisma.call.findFirstOrThrow({
      where: { restaurantId, providerCallId: { startsWith: "demo-fixed-during-call-" } },
      include: { tickets: true },
    });
    expect(fixed.tickets).toHaveLength(1);
    expect(fixed.tickets[0]?.total).toBe(32000);
  });

  it("picks a random scenario when none is given, and rejects an unknown one", async () => {
    expect((await simulate(owner)).status).toBe(201);
    expect((await simulate(owner, "nope")).status).toBe(400);
  }, 60_000);

  it("needs a login and the web app's Origin", async () => {
    expect((await request(demoApp).get("/api/demo")).status).toBe(401);
    expect((await owner.post("/api/demo/simulate").set("Origin", "https://evil.example").send({})).status).toBe(403);
  });
});
