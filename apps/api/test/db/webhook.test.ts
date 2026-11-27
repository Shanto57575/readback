import request from "supertest";
import { beforeAll, describe, expect, it } from "vitest";
import type { EventProcessor } from "../../src/processing/event-processor.js";
import { createTestApp } from "../helpers/app.js";
import { getTestPrisma } from "../helpers/db.js";
import { hmacHeaders, loadFixture } from "../helpers/vapi.js";
import { sendWebhook, setupVapiRestaurant, type TestConnection } from "../helpers/vapi-connection.js";

// A processor that only records what was queued, so these tests see the webhook on its own.
const queued: string[] = [];
const recordingProcessor: EventProcessor = {
  enqueue: (id) => void queued.push(id),
  whenIdle: async () => {},
  retryPending: async () => 0,
};
const app = createTestApp(recordingProcessor);
const status = loadFixture("status-in-progress");
const path = (connection: TestConnection) => `/api/webhooks/vapi/${connection.connectionId}`;

describe("webhook auth", () => {
  let bearer: TestConnection;
  let hmac: TestConnection;

  beforeAll(async () => {
    bearer = (await setupVapiRestaurant(app, "hook-bearer@example.com")).connection;
    hmac = (await setupVapiRestaurant(app, "hook-hmac@example.com", "hmac")).connection;
  });

  it("answers 404 for an unknown connection", async () => {
    const res = await sendWebhook(app, { ...bearer, connectionId: "missing" }, status);
    expect(res.status).toBe(404);
  });

  it("accepts a valid bearer secret or X-Vapi-Secret, and rejects a wrong or missing one", async () => {
    expect((await sendWebhook(app, bearer, status)).status).toBe(200);
    const legacy = await request(app).post(path(bearer)).set("x-vapi-secret", bearer.secret)
      .set("content-type", "application/json").send(JSON.stringify(loadFixture("status-ended")));
    expect(legacy.status).toBe(200);
    expect((await sendWebhook(app, { ...bearer, secret: "wrong" }, status)).status).toBe(401);
    const missing = await request(app).post(path(bearer)).set("content-type", "application/json").send("{}");
    expect(missing.status).toBe(401);
  });

  it("accepts a valid HMAC signature and rejects a wrong or stale one", async () => {
    expect((await sendWebhook(app, hmac, status)).status).toBe(200);
    expect((await sendWebhook(app, { ...hmac, secret: "wrong" }, status)).status).toBe(401);
    const body = JSON.stringify(status);
    const stale = hmacHeaders(body, hmac.secret, Date.now() - 6 * 60 * 1000);
    const res = await request(app).post(path(hmac)).set(stale).set("content-type", "application/json").send(body);
    expect(res.status).toBe(401);
  });

  it("does not let connection A's secret write into restaurant B", async () => {
    const res = await sendWebhook(app, { ...hmac, authMode: "bearer", secret: bearer.secret }, status);
    expect(res.status).toBe(401);
  });

  it("answers 400 for malformed JSON or a body that is not a Vapi message", async () => {
    const bad = await request(app).post(path(bearer)).set("authorization", `Bearer ${bearer.secret}`)
      .set("content-type", "application/json").send("{not json");
    expect(bad.status).toBe(400);
    expect((await sendWebhook(app, bearer, { hello: "world" })).status).toBe(400);
  });
});

describe("webhook storage", () => {
  let connection: TestConnection;

  beforeAll(async () => {
    connection = (await setupVapiRestaurant(app, "hook-store@example.com")).connection;
  });

  it("stores the raw event, answers 200 and only then queues processing", async () => {
    queued.length = 0;
    const res = await sendWebhook(app, connection, loadFixture("eocr-clean"));
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ ok: true });

    const event = await getTestPrisma().webhookEvent.findFirstOrThrow({
      where: { connectionId: connection.connectionId, type: "end-of-call-report" },
    });
    expect(event).toMatchObject({ dedupKey: "end-of-call-report:call-clean-1", processedAt: null, attempts: 0 });
    expect(event.payload).toEqual(loadFixture("eocr-clean"));
    expect(queued).toEqual([event.id]);
  });

  it("acknowledges a duplicate without storing or queueing it again", async () => {
    queued.length = 0;
    const res = await sendWebhook(app, connection, loadFixture("eocr-clean-duplicate"));
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ ok: true, duplicate: true });
    expect(queued).toEqual([]);
    const count = await getTestPrisma().webhookEvent.count({
      where: { connectionId: connection.connectionId, type: "end-of-call-report" },
    });
    expect(count).toBe(1);
  });

  it("stores two statuses of the same call separately", async () => {
    await sendWebhook(app, connection, loadFixture("status-in-progress")).expect(200);
    await sendWebhook(app, connection, loadFixture("status-ended")).expect(200);
    const count = await getTestPrisma().webhookEvent.count({
      where: { connectionId: connection.connectionId, type: "status-update" },
    });
    expect(count).toBe(2);
  });
});
