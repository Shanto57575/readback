import dhakaMenu from "@readback/shared/fixtures/dhaka-burger-house.menu.json" with { type: "json" };
import request from "supertest";
import type { createApp } from "../../src/app.js";
import { registerOwner, TEST_WEB_ORIGIN } from "./app.js";
import { hmacHeaders } from "./vapi.js";

type App = ReturnType<typeof createApp>;
export type TestConnection = { connectionId: string; secret: string; restaurantId: string; authMode: "bearer" | "hmac" };

// A restaurant with the Dhaka menu and a Vapi connection, set up through the real API.
export async function setupVapiRestaurant(app: App, email: string, authMode: "bearer" | "hmac" = "bearer") {
  const { agent, me } = await registerOwner(app, email);
  await agent.post("/api/menu/import").set("Origin", TEST_WEB_ORIGIN).send(dhakaMenu).expect(200);
  const res = await agent.post("/api/connections/vapi").set("Origin", TEST_WEB_ORIGIN).send({ authMode }).expect(201);
  const connection: TestConnection = {
    connectionId: res.body.connection.id,
    secret: res.body.secret,
    restaurantId: me.restaurant.id,
    authMode,
  };
  return { agent, connection };
}

// POSTs a payload the way Vapi would, signed for the connection's auth mode.
export function sendToVapiRoute(app: App, path: string, connection: TestConnection, payload: unknown) {
  const body = JSON.stringify(payload);
  const auth =
    connection.authMode === "hmac"
      ? hmacHeaders(body, connection.secret, Date.now())
      : { authorization: `Bearer ${connection.secret}` };
  return request(app).post(path).set("content-type", "application/json").set(auth).send(body);
}

export const sendWebhook = (app: App, connection: TestConnection, payload: unknown) =>
  sendToVapiRoute(app, `/api/webhooks/vapi/${connection.connectionId}`, connection, payload);
