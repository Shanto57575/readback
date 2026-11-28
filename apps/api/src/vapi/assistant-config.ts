import type { Menu } from "@readback/verifier";
import { buildSystemPrompt, STRUCTURED_DATA_PROMPT } from "./assistant-prompt.js";

// The Vapi assistant Readback creates (POST /assistant) or updates (PATCH /assistant/:id).
// Every field name here was checked against Vapi's OpenAPI spec (api.vapi.ai/api-json),
// see docs/verification-log.md. Pure: same input, same config.

// Transcriber setups for the phase-4 experiment. The label is stored on each call.
export const TRANSCRIBERS = {
  en: { provider: "deepgram", model: "nova-3", language: "en" },
  T1: { provider: "deepgram", model: "nova-3", language: "bn" },
  T2: { provider: "deepgram", model: "nova-3", language: "multi" },
} as const;
export type TranscriberLabel = keyof typeof TRANSCRIBERS;

// English calls use an English preset voice; the Bangla setups share one Bengali voice.
const ENGLISH_VOICE = { provider: "azure", voiceId: "andrew" } as const;
const BENGALI_VOICE = { provider: "azure", voiceId: "bn-BD-NabanitaNeural" } as const;

const FIRST_MESSAGE = {
  en: "Hello, thanks for calling! What would you like to order?",
  bn: "আসসালামু আলাইকুম! কী অর্ডার করবেন?",
};

// Short calls protect the free credit.
export const MAX_CALL_SECONDS = 90;

export type AssistantInput = {
  restaurantName: string;
  currency: string;
  menu: Menu;
  webhookUrl: string;
  toolUrl: string;
  secret: string;
  transcriber: TranscriberLabel;
};

export function buildAssistantConfig(input: AssistantInput) {
  const english = input.transcriber === "en";
  // Our routes accept the shared secret in X-Vapi-Secret (see vapi/auth.ts).
  const headers = { "X-Vapi-Secret": input.secret };
  return {
    name: `Readback ${input.restaurantName}`.slice(0, 40),
    firstMessage: english ? FIRST_MESSAGE.en : FIRST_MESSAGE.bn,
    maxDurationSeconds: MAX_CALL_SECONDS,
    transcriber: TRANSCRIBERS[input.transcriber],
    voice: english ? ENGLISH_VOICE : BENGALI_VOICE,
    model: {
      provider: "openai",
      model: "gpt-4.1-mini",
      temperature: 0.2,
      messages: [{ role: "system", content: buildSystemPrompt(input.restaurantName, input.menu, input.currency) }],
      tools: [submitOrderTool(input.toolUrl, headers)],
    },
    serverMessages: ["status-update", "end-of-call-report", "language-change-detected"],
    server: {
      url: input.webhookUrl,
      headers,
      timeoutSeconds: 20,
      backoffPlan: { type: "exponential", maxRetries: 5, baseDelaySeconds: 1 },
    },
    analysisPlan: {
      summaryPlan: {
        messages: [
          { role: "system", content: "Summarize the call in English in 2 sentences." },
          { role: "user", content: "Here is the transcript:\n\n{{transcript}}" },
        ],
      },
      structuredDataPlan: {
        enabled: true,
        schema: STRUCTURED_DATA_SCHEMA,
        messages: [
          { role: "system", content: STRUCTURED_DATA_PROMPT },
          { role: "user", content: "Here is the transcript:\n\n{{transcript}}\n\nThe call ended because: {{endedReason}}" },
        ],
      },
    },
    metadata: { app: "readback", transcriberConfig: input.transcriber },
  };
}

const ORDER_LINES = {
  type: "array",
  items: {
    type: "object",
    properties: {
      name: { type: "string", description: "Item name" },
      quantity: { type: "integer", description: "How many" },
      modifiers: { type: "array", items: { type: "string" }, description: "Choices like size or extra cheese" },
    },
    required: ["name", "quantity", "modifiers"],
  },
};

const STRUCTURED_DATA_SCHEMA = {
  type: "object",
  properties: {
    requestedOrder: { type: "object", properties: { lines: ORDER_LINES }, required: ["lines"] },
    confirmedOrder: { type: "object", properties: { lines: ORDER_LINES }, required: ["lines"] },
    confirmedTotal: { type: "number" },
    customerLanguage: { type: "string", enum: ["bn", "en", "mixed", "other"] },
    orderPlaced: { type: "boolean" },
  },
  required: ["requestedOrder", "confirmedOrder", "confirmedTotal", "customerLanguage", "orderPlaced"],
};

function submitOrderTool(toolUrl: string, headers: Record<string, string>) {
  return {
    type: "function",
    function: {
      name: "submit_order",
      description: "Send the confirmed order to the kitchen. Call only after the customer accepted the read-back.",
      parameters: {
        type: "object",
        properties: {
          lines: ORDER_LINES,
          customerName: { type: "string", description: "The customer's name, if they gave one" },
        },
        required: ["lines"],
      },
    },
    server: { url: toolUrl, headers, timeoutSeconds: 20 },
  };
}
