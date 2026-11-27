import { describe, expect, it } from "vitest";
import { verifyVapiRequest } from "../../src/vapi/auth.js";
import { buildReplayRequest } from "../../src/vapi/replay-request.js";
import { loadFixture } from "../helpers/vapi.js";

const now = 1_790_000_000_000;
const bearer = { id: "conn-1", authMode: "bearer", secret: "s".repeat(64) } as const;
const hmac = { ...bearer, authMode: "hmac" } as const;

describe("buildReplayRequest", () => {
  it("sends server messages to the webhook and tool calls to the tool URL", () => {
    expect(buildReplayRequest(loadFixture("eocr-clean"), bearer, "http://localhost:4000/", now).url).toBe(
      "http://localhost:4000/api/webhooks/vapi/conn-1",
    );
    expect(buildReplayRequest(loadFixture("tool-calls-valid"), bearer, "http://localhost:4000", now).url).toBe(
      "http://localhost:4000/api/vapi/conn-1/tools",
    );
  });

  it("produces requests our own auth accepts, in both modes", () => {
    for (const connection of [bearer, hmac]) {
      const request = buildReplayRequest(loadFixture("status-ended"), connection, "http://x", now);
      const result = verifyVapiRequest(Buffer.from(request.body), request.headers, connection, now);
      expect(result.ok, connection.authMode).toBe(true);
    }
  });

  it("can replay a fixture as another call", () => {
    const request = buildReplayRequest(loadFixture("eocr-clean"), bearer, "http://x", now, "demo-7");
    expect(JSON.parse(request.body).message.call.id).toBe("demo-7");
    expect(loadFixture("eocr-clean")).toMatchObject({ message: { call: { id: "call-clean-1" } } });
  });

  it("refuses something that is not a Vapi payload", () => {
    expect(() => buildReplayRequest({ hello: 1 }, bearer, "http://x", now)).toThrow(/Not a Vapi payload/);
  });
});
