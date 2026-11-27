import { extractedLineSchema } from "@readback/shared";
import demoFile from "@readback/shared/fixtures/demo-calls.json" with { type: "json" };
import { z } from "zod";

// Demo scenarios (packages/shared/fixtures/demo-calls.json) turned into the messages Vapi would
// send for one call, in order: status, every submit_order tool call, language, report, ended.

const scenarioSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/),
  name: z.string(),
  language: z.string().optional(),
  transcript: z.string(),
  summary: z.string(),
  requested: z.array(extractedLineSchema),
  confirmed: z.array(extractedLineSchema).nullable(),
  confirmedTotal: z.number().nullable(), // major units, as spoken
  toolCalls: z.array(z.array(extractedLineSchema)),
});

export type DemoScenario = z.infer<typeof scenarioSchema>;

export const DEMO_SCENARIOS: DemoScenario[] = z.object({ scenarios: z.array(scenarioSchema).min(1) }).parse(demoFile).scenarios;

const DURATION_MS = 95_000;

export function trafficFor(scenario: DemoScenario, callId: string, nowMs: number): unknown[] {
  const call = { id: callId };
  const startedAt = new Date(nowMs - DURATION_MS).toISOString();
  const status = (value: string) => ({ message: { type: "status-update", status: value, call } });

  const toolCalls = scenario.toolCalls.map((lines, index) => ({
    message: {
      type: "tool-calls",
      call,
      toolCallList: [{ id: `${callId}-tool-${index + 1}`, type: "function", function: { name: "submit_order", arguments: { lines } } }],
    },
  }));

  const structuredData: Record<string, unknown> = { requestedOrder: { lines: scenario.requested } };
  if (scenario.confirmed) structuredData.confirmedOrder = { lines: scenario.confirmed };
  if (scenario.confirmedTotal !== null) structuredData.confirmedTotal = scenario.confirmedTotal;

  const report = {
    message: {
      type: "end-of-call-report",
      call,
      endedReason: "customer-ended-call",
      startedAt,
      endedAt: new Date(nowMs).toISOString(),
      cost: 0.0845,
      artifact: { transcript: scenario.transcript, messages: [] },
      analysis: { summary: scenario.summary, structuredData },
    },
  };
  const language = scenario.language
    ? [{ message: { type: "language-change-detected", language: scenario.language, call } }]
    : [];

  return [status("in-progress"), ...toolCalls, ...language, report, status("ended")];
}
