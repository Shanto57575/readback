import request from "supertest";
import { describe, expect, it } from "vitest";
import { SESSION_COOKIE } from "../../src/auth/session.js";
import { createTestApp, registerOwner, TEST_PASSWORD, TEST_WEB_ORIGIN } from "../helpers/app.js";
import { getTestPrisma } from "../helpers/db.js";

const app = createTestApp();
const post = (path: string) => request(app).post(path).set("Origin", TEST_WEB_ORIGIN);

function sessionCookieHeader(res: request.Response): string {
  const cookies = ([] as string[]).concat(res.headers["set-cookie"] ?? []);
  const cookie = cookies.find((c) => c.startsWith(`${SESSION_COOKIE}=`));
  if (!cookie) throw new Error("no session cookie set");
  return cookie;
}

describe("register", () => {
  it("creates the restaurant and owner, and sets an httpOnly SameSite=Lax cookie", async () => {
    const res = await post("/api/auth/register").send({
      restaurantName: "Dhaka Burger House",
      email: "Owner@Example.com",
      password: TEST_PASSWORD,
    });
    expect(res.status).toBe(201);
    expect(res.body.user.email).toBe("owner@example.com");
    expect(res.body.restaurant).toMatchObject({ name: "Dhaka Burger House", currency: "BDT" });
    expect(res.body.user).not.toHaveProperty("passwordHash");

    const cookie = sessionCookieHeader(res);
    expect(cookie).toMatch(/HttpOnly/i);
    expect(cookie).toMatch(/SameSite=Lax/i);
  });

  it("returns 409 when the email is already registered", async () => {
    await registerOwner(app, "taken@example.com");
    const res = await post("/api/auth/register").send({
      restaurantName: "Another",
      email: "TAKEN@example.com",
      password: TEST_PASSWORD,
    });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe("EMAIL_TAKEN");
  });

  it("returns 400 for invalid input", async () => {
    const res = await post("/api/auth/register").send({ email: "bad", password: "x" });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("VALIDATION_ERROR");
  });
});

describe("login", () => {
  it("sets a session cookie that works for /api/me", async () => {
    await registerOwner(app, "login@example.com");
    const agent = request.agent(app);
    const login = await agent
      .post("/api/auth/login")
      .set("Origin", TEST_WEB_ORIGIN)
      .send({ email: "login@example.com", password: TEST_PASSWORD });
    expect(login.status).toBe(200);
    sessionCookieHeader(login);

    const me = await agent.get("/api/me");
    expect(me.status).toBe(200);
    expect(me.body.user.email).toBe("login@example.com");
  });

  it("returns the same 401 for a wrong password and an unknown email", async () => {
    await registerOwner(app, "wrongpw@example.com");
    const wrong = await post("/api/auth/login").send({ email: "wrongpw@example.com", password: "nope-nope" });
    const unknown = await post("/api/auth/login").send({ email: "nobody@example.com", password: "nope-nope" });
    expect(wrong.status).toBe(401);
    expect(unknown.status).toBe(401);
    expect(wrong.body).toEqual(unknown.body);
  });
});

describe("sessions", () => {
  it("GET /api/me returns 401 without a session", async () => {
    const res = await request(app).get("/api/me");
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe("UNAUTHENTICATED");
  });

  it("GET /api/me returns 401 for a tampered cookie", async () => {
    const res = await request(app).get("/api/me").set("Cookie", `${SESSION_COOKIE}=s%3Afake.sig`);
    expect(res.status).toBe(401);
  });

  it("logout invalidates the session, even for a saved copy of the cookie", async () => {
    const { agent } = await registerOwner(app, "logout@example.com");
    const sessionsBefore = await getTestPrisma().session.count();

    const logout = await agent.post("/api/auth/logout").set("Origin", TEST_WEB_ORIGIN);
    expect(logout.status).toBe(204);
    expect(await getTestPrisma().session.count()).toBe(sessionsBefore - 1);
    expect((await agent.get("/api/me")).status).toBe(401);
  });

  it("an expired session returns 401 and is deleted", async () => {
    const { agent, me } = await registerOwner(app, "expired@example.com");
    const prisma = getTestPrisma();
    await prisma.session.updateMany({
      where: { userId: me.user.id },
      data: { expiresAt: new Date(Date.now() - 1000) },
    });

    expect((await agent.get("/api/me")).status).toBe(401);
    expect(await prisma.session.count({ where: { userId: me.user.id } })).toBe(0);
  });
});
