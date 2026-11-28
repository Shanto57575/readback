import request from "supertest";
import { beforeAll, describe, expect, it } from "vitest";
import { decryptSecret } from "../../src/crypto/secret-box.js";
import {
  createTestApp,
  registerOwner,
  TEST_ENC_KEY,
  TEST_PUBLIC_API_URL,
  TEST_WEB_ORIGIN,
  type Agent,
} from "../helpers/app.js";
import { getTestPrisma } from "../helpers/db.js";

const app = createTestApp();

const createConnection = (agent: Agent, body: object = {}) =>
  agent.post("/api/connections/vapi").set("Origin", TEST_WEB_ORIGIN).send(body);

describe("Vapi connection", () => {
  let owner: Agent;
  let restaurantId: string;

  beforeAll(async () => {
    const registered = await registerOwner(app, "conn@example.com");
    owner = registered.agent;
    restaurantId = registered.me.restaurant.id;
  });

  it("answers 404 before a connection exists", async () => {
    expect((await owner.get("/api/connections/vapi")).status).toBe(404);
  });

  it("creates a connection and shows the secret once", async () => {
    const res = await createConnection(owner);
    expect(res.status).toBe(201);
    expect(res.headers["cache-control"]).toBe("no-store");
    const { id } = res.body.connection;
    expect(res.body).toEqual({
      connection: { id, provider: "vapi", authMode: "bearer", assistantId: null },
      webhookUrl: `${TEST_PUBLIC_API_URL}/api/webhooks/vapi/${id}`,
      toolUrl: `${TEST_PUBLIC_API_URL}/api/vapi/${id}/tools`,
      secret: expect.stringMatching(/^[0-9a-f]{64}$/),
    });

    const stored = await getTestPrisma().providerConnection.findUniqueOrThrow({ where: { id } });
    expect(stored.restaurantId).toBe(restaurantId);
    expect(stored.secretEncrypted).not.toContain(res.body.secret);
    expect(decryptSecret(stored.secretEncrypted, TEST_ENC_KEY)).toBe(res.body.secret);
  });

  it("never returns the secret on GET", async () => {
    const res = await owner.get("/api/connections/vapi");
    expect(res.status).toBe(200);
    expect(res.body).not.toHaveProperty("secret");
    expect(JSON.stringify(res.body)).not.toMatch(/secret/i);
  });

  it("rotates the secret and keeps the same URLs", async () => {
    const before = await owner.get("/api/connections/vapi");
    // The linked assistant (set only by vapi:setup) survives a rotation.
    await getTestPrisma().providerConnection.update({ where: { restaurantId }, data: { assistantId: "asst_linked" } });
    const res = await createConnection(owner, { authMode: "hmac" });
    expect(res.status).toBe(200);
    expect(res.body.webhookUrl).toBe(before.body.webhookUrl);
    expect(res.body.connection).toMatchObject({ authMode: "hmac", assistantId: "asst_linked" });

    const stored = await getTestPrisma().providerConnection.findUniqueOrThrow({
      where: { restaurantId },
    });
    expect(decryptSecret(stored.secretEncrypted, TEST_ENC_KEY)).toBe(res.body.secret);
    expect(await getTestPrisma().providerConnection.count({ where: { restaurantId } })).toBe(1);
  });

  it("never lets the client choose the assistant (another restaurant's calls would follow)", async () => {
    const res = await createConnection(owner, { authMode: "hmac", assistantId: "someone-elses-assistant" });
    expect(res.status).toBe(200);
    expect(res.body.connection.assistantId).toBe("asst_linked");
  });

  it("rejects an unknown auth mode", async () => {
    const res = await createConnection(owner, { authMode: "basic" });
    expect(res.status).toBe(400);
  });

  it("needs a login and the web app's Origin", async () => {
    expect((await request(app).get("/api/connections/vapi")).status).toBe(401);
    const res = await owner.post("/api/connections/vapi").set("Origin", "https://evil.example");
    expect(res.status).toBe(403);
  });

  it("gives each restaurant its own connection", async () => {
    const other = (await registerOwner(app, "conn-b@example.com")).agent;
    expect((await other.get("/api/connections/vapi")).status).toBe(404);
    const res = await createConnection(other, { restaurantId });
    expect(res.status).toBe(201);
    const mine = await owner.get("/api/connections/vapi");
    expect(res.body.connection.id).not.toBe(mine.body.connection.id);
    expect(mine.body.connection.authMode).toBe("hmac");
  });
});
