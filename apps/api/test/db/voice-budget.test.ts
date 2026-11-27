import { beforeAll, describe, expect, it } from "vitest";
import { upsertCall } from "../../src/processing/call-upsert.js";
import { createEventProcessor } from "../../src/processing/event-processor.js";
import { spentOnDay, utcDay } from "../../src/processing/spend.js";
import type { NormalizedCall } from "../../src/vapi/types.js";
import { createTestApp, testLogger, type Agent } from "../helpers/app.js";
import { messageFor } from "../helpers/calls.js";
import { getTestPrisma } from "../helpers/db.js";
import { sendWebhook, setupVapiRestaurant, type TestConnection } from "../helpers/vapi-connection.js";

const prisma = getTestPrisma();
const processor = createEventProcessor(prisma, testLogger);
// A 0.20 USD daily limit: two reports of 0.1234 USD go over it.
const app = createTestApp(processor, { voiceBudgetMicros: 200_000 });

function reportToday(callId: string) {
  const payload = messageFor("eocr-clean", callId);
  const now = Date.now();
  payload.message.startedAt = new Date(now - 60_000).toISOString();
  payload.message.endedAt = new Date(now).toISOString();
  return payload;
}

describe("voice budget", () => {
  let owner: Agent;
  let connection: TestConnection;

  beforeAll(async () => {
    ({ agent: owner, connection } = await setupVapiRestaurant(app, "budget@example.com"));
  });

  it("starts the day with nothing spent", async () => {
    const res = await owner.get("/api/voice/budget");
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ spentMicros: 0, limitMicros: 200_000, allowed: true });
  });

  it("adds each processed call's cost and blocks calls past the limit", async () => {
    await sendWebhook(app, connection, reportToday("budget-1")).expect(200);
    await processor.whenIdle();
    expect((await owner.get("/api/voice/budget")).body).toEqual({ spentMicros: 123_400, limitMicros: 200_000, allowed: true });

    await sendWebhook(app, connection, reportToday("budget-2")).expect(200);
    await processor.whenIdle();
    expect((await owner.get("/api/voice/budget")).body).toEqual({ spentMicros: 246_800, limitMicros: 200_000, allowed: false });
  });

  it("counts a call's cost once when its report is processed again", async () => {
    const event: NormalizedCall = {
      eventType: "end-of-call-report",
      providerCallId: "budget-again",
      endedAt: new Date("2026-01-02T10:00:00Z"),
      costMicros: 50_000,
      raw: {},
    };
    await upsertCall(prisma, connection.restaurantId, event);
    await upsertCall(prisma, connection.restaurantId, event);
    await upsertCall(prisma, connection.restaurantId, { ...event, costMicros: 70_000 }); // a corrected cost
    expect(await spentOnDay(prisma, connection.restaurantId, new Date("2026-01-02T23:00:00Z"))).toBe(70_000);
  });

  it("is per restaurant", async () => {
    const other = await setupVapiRestaurant(app, "budget-other@example.com");
    expect((await other.agent.get("/api/voice/budget")).body.spentMicros).toBe(0);
  });

  it("needs a login", async () => {
    const { default: request } = await import("supertest");
    expect((await request(app).get("/api/voice/budget")).status).toBe(401);
  });
});

describe("utcDay", () => {
  it("cuts the time off in UTC", () => {
    expect(utcDay(new Date("2026-11-28T23:59:59+06:00")).toISOString()).toBe("2026-11-28T00:00:00.000Z");
    expect(utcDay(new Date("2026-11-28T03:00:00+06:00")).toISOString()).toBe("2026-11-27T00:00:00.000Z");
  });
});
