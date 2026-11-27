import type { createApp } from "../../src/app.js";
import type { EventProcessor } from "../../src/processing/event-processor.js";
import { loadFixture } from "./vapi.js";
import { sendToVapiRoute, sendWebhook, type TestConnection } from "./vapi-connection.js";

type App = ReturnType<typeof createApp>;
type Line = { name: string; quantity: number; modifiers: string[] };

// Builders for realistic Vapi traffic, sent through the real tool and webhook routes.

export function reportFor(callId: string, requested: Line[], confirmed: Line[], confirmedTotal: number) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const payload = structuredClone(loadFixture("eocr-clean")) as any;
  payload.message.call.id = callId;
  payload.message.analysis.structuredData = {
    requestedOrder: { lines: requested },
    confirmedOrder: { lines: confirmed },
    confirmedTotal,
  };
  return payload;
}

export function toolCallFor(callId: string, toolCallId: string, lines: Line[]) {
  return {
    message: {
      type: "tool-calls",
      call: { id: callId },
      toolCallList: [{ id: toolCallId, type: "function", function: { name: "submit_order", arguments: { lines } } }],
    },
  };
}

export function messageFor(fixture: string, callId: string) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const payload = structuredClone(loadFixture(fixture)) as any;
  payload.message.call.id = callId;
  return payload;
}

export const beef = (quantity: number): Line[] => [{ name: "beef burger", quantity, modifiers: [] }];

// Four calls: clean with a ticket, read-back differs (no ticket), quantity changed after the
// ticket, and one that only has a status. Returns after everything is processed.
export async function seedFourCalls(app: App, processor: EventProcessor, connection: TestConnection) {
  const tool = (payload: unknown) =>
    sendToVapiRoute(app, `/api/vapi/${connection.connectionId}/tools`, connection, payload).expect(200);
  const hook = (payload: unknown) => sendWebhook(app, connection, payload).expect(200);

  await hook(messageFor("status-in-progress", "c1-clean"));
  await tool(toolCallFor("c1-clean", "t1", beef(2)));
  await hook(reportFor("c1-clean", beef(2), beef(2), 560));
  await hook(messageFor("language-change", "c1-clean"));
  await processor.whenIdle();
  await hook(reportFor("c2-differs", beef(2), beef(1), 280));
  await processor.whenIdle();
  await hook(messageFor("status-in-progress", "c3-changed"));
  await tool(toolCallFor("c3-changed", "t1", beef(2)));
  await hook(reportFor("c3-changed", beef(3), beef(3), 840));
  await processor.whenIdle();
  await hook(messageFor("status-in-progress", "c4-status-only"));
  await processor.whenIdle();
}
