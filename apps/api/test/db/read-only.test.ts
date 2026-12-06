import { beforeAll, describe, expect, it } from "vitest";
import { createTestApp, registerOwner, TEST_WEB_ORIGIN, type Agent } from "../helpers/app.js";
import { getTestPrisma } from "../helpers/db.js";

// The public demo login: its password is in the web bundle, so it may look and review only.
const app = createTestApp();
let demo: Agent;

beforeAll(async () => {
  const { agent, me } = await registerOwner(app, "read-only@example.com");
  await getTestPrisma().user.update({ where: { id: me.user.id }, data: { readOnly: true } });
  demo = agent;
});

describe("read-only login", () => {
  it("says it is read-only in /api/me", async () => {
    const res = await demo.get("/api/me");
    expect(res.status).toBe(200);
    expect(res.body.user.readOnly).toBe(true);
  });

  it("can still read the menu and the connection", async () => {
    expect((await demo.get("/api/menu")).status).toBe(200);
    expect((await demo.get("/api/connections/vapi")).status).toBe(404); // none yet, but not refused
  });

  it.each([
    ["post", "/api/menu/import"],
    ["post", "/api/menu/items"],
    ["patch", "/api/menu/items/some-id"],
    ["delete", "/api/menu/items/some-id"],
    ["delete", "/api/menu/modifiers/some-id"],
    ["post", "/api/connections/vapi"],
  ] as const)("refuses %s %s", async (method, path) => {
    const res = await demo[method](path).set("Origin", TEST_WEB_ORIGIN).send({});
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe("READ_ONLY");
  });

  it("can still review findings (unknown id: 404, not refused)", async () => {
    const res = await demo
      .patch("/api/findings/00000000-0000-7000-8000-000000000000")
      .set("Origin", TEST_WEB_ORIGIN)
      .send({ reviewStatus: "confirmed_error" });
    expect(res.status).toBe(404);
  });

  it("does not limit a normal owner", async () => {
    const { agent } = await registerOwner(app, "normal-owner@example.com");
    const res = await agent.post("/api/connections/vapi").set("Origin", TEST_WEB_ORIGIN).send({});
    expect(res.status).toBe(201);
  });
});
