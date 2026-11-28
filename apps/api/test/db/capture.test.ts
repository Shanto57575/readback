import { mkdtempSync, readdirSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import request from "supertest";
import { beforeAll, describe, expect, it } from "vitest";
import { createEventProcessor } from "../../src/processing/event-processor.js";
import { createTestApp, testLogger } from "../helpers/app.js";
import { messageFor, toolCallFor } from "../helpers/calls.js";
import { redactVapiPayload } from "../../src/vapi/redact.js";
import { getTestPrisma } from "../helpers/db.js";
import { sendToVapiRoute, sendWebhook, setupVapiRestaurant, type TestConnection } from "../helpers/vapi-connection.js";

const captureDir = mkdtempSync(path.join(tmpdir(), "readback-capture-"));
const processor = createEventProcessor(getTestPrisma(), testLogger);
const app = createTestApp(processor, { vapiCaptureDir: captureDir });

describe("VAPI_CAPTURE_DIR", () => {
  let connection: TestConnection;
  beforeAll(async () => {
    connection = (await setupVapiRestaurant(app, "capture@example.com")).connection;
  });

  it("saves the redacted body of authenticated webhook and tool requests, never the secret", async () => {
    // Like a real report, it carries a copy of the assistant with our secret in its server headers.
    const report = messageFor("eocr-clean", "capture-1");
    const server = { url: "https://t.example", headers: { "X-Vapi-Secret": connection.secret } };
    report.message.assistant = { metadata: { transcriberConfig: "en" }, server };
    const tool = { message: { ...toolCallFor("capture-1", "t1", [{ name: "coke", quantity: 1, modifiers: ["regular"] }]).message, assistant: { server } } };
    await sendWebhook(app, connection, report).expect(200);
    await sendToVapiRoute(app, `/api/vapi/${connection.connectionId}/tools`, connection, tool).expect(200);
    await processor.whenIdle();

    const files = readdirSync(captureDir).sort();
    expect(files.filter((f) => f.endsWith("-webhook.json"))).toHaveLength(1);
    expect(files.filter((f) => f.endsWith("-tool-calls.json"))).toHaveLength(1);
    const saved = files.map((f) => readFileSync(path.join(captureDir, f), "utf8"));
    expect(saved.map((s) => JSON.parse(s))).toEqual(expect.arrayContaining([redactVapiPayload(report), redactVapiPayload(tool)]));
    expect(saved.join("")).not.toContain(connection.secret);

    // Nor does the database keep it: the stored event and the call's raw payload are redacted.
    const prisma = getTestPrisma();
    const event = await prisma.webhookEvent.findFirstOrThrow({ where: { connectionId: connection.connectionId, type: "end-of-call-report" } });
    const call = await prisma.call.findFirstOrThrow({ where: { restaurantId: connection.restaurantId, providerCallId: "capture-1" } });
    expect(JSON.stringify(event.payload)).not.toContain(connection.secret);
    expect(JSON.stringify(call.raw)).not.toContain(connection.secret);
    expect(call.transcriberConfig).toBe("en");
  });

  it("saves nothing for a request that fails auth", async () => {
    const before = readdirSync(captureDir).length;
    await request(app)
      .post(`/api/webhooks/vapi/${connection.connectionId}`)
      .set("authorization", "Bearer wrong")
      .send(messageFor("eocr-clean", "capture-2"))
      .expect(401);
    expect(readdirSync(captureDir)).toHaveLength(before);
  });
});
