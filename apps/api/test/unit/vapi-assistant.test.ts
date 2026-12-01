import type { Menu } from "@readback/verifier";
import { describe, expect, it, vi } from "vitest";
import { minorToMajorText } from "../../src/processing/money.js";
import { buildSnapshots } from "../../src/processing/snapshots.js";
import { buildAssistantConfig, MAX_CALL_SECONDS } from "../../src/vapi/assistant-config.js";
import { buildSystemPrompt } from "../../src/vapi/assistant-prompt.js";
import type { NormalizedCall } from "../../src/vapi/types.js";
import { VapiApiError, vapiRequest } from "../../src/vapi/vapi-api.js";
import { testLogger } from "../helpers/app.js";

const menu: Menu = {
  items: [
    {
      id: "i1",
      name: "Coke",
      category: "Drinks",
      basePrice: 6000,
      available: true,
      aliases: ["কোক"],
      modifierGroups: [
        {
          id: "g1",
          name: "Size",
          required: true,
          minSelect: 1,
          maxSelect: 1,
          modifiers: [
            { id: "m1", name: "Regular", priceDelta: 0, available: true, aliases: [] },
            { id: "m2", name: "Large", priceDelta: 2050, available: true, aliases: [] },
            { id: "m3", name: "Jumbo", priceDelta: 9000, available: false, aliases: [] },
          ],
        },
      ],
    },
    { id: "i2", name: "Pizza", category: "Mains", basePrice: 50000, available: false, aliases: [], modifierGroups: [] },
  ],
};

const input = {
  restaurantName: "Dhaka Burger House",
  currency: "BDT",
  menu,
  webhookUrl: "https://t.example/api/webhooks/vapi/conn",
  toolUrl: "https://t.example/api/vapi/conn/tools",
  secret: "s3cret",
  transcriber: "en" as const,
};

describe("minorToMajorText", () => {
  it("prints minor units as the agent would say them", () => {
    expect(minorToMajorText(28000, "BDT")).toBe("280");
    expect(minorToMajorText(1250, "USD")).toBe("12.50");
    expect(minorToMajorText(1205, "USD")).toBe("12.05");
    expect(minorToMajorText(-500, "BDT")).toBe("-5");
    expect(minorToMajorText(500, "JPY")).toBe("500");
  });
});

describe("buildSystemPrompt", () => {
  const prompt = buildSystemPrompt("Dhaka Burger House", menu, "BDT");

  it("lists available items with prices, aliases and choices", () => {
    expect(prompt).toContain("- Coke: 60 (also called: কোক)");
    expect(prompt).toContain("Size (required, pick one): Regular, Large +20.50");
  });

  it("leaves out unavailable items and choices", () => {
    expect(prompt).not.toContain("Pizza");
    expect(prompt).not.toContain("Jumbo");
  });

  it("has the agent read back check_order's total instead of adding prices itself", () => {
    expect(prompt).toMatch(/Never add up prices yourself/);
    expect(prompt).toMatch(/read back exactly its items and total/);
    expect(prompt).toMatch(/Call submit_order only after the customer says yes/);
  });

  it("speaks money as taka, never the currency code, and never says the restaurant name", () => {
    expect(prompt).toContain('"560 taka"');
    expect(prompt).not.toContain("BDT");
    expect(prompt).not.toContain("Dhaka Burger House");
  });

  it("asks before guessing and hangs up when done", () => {
    expect(prompt).toContain('"Anything else?"');
    expect(prompt).toMatch(/replaces an item or is added, ask/);
    expect(prompt).toMatch(/use the endCall tool to hang up/);
  });
});

describe("buildAssistantConfig", () => {
  it("points the webhook and tool at our URLs with the shared secret", () => {
    const config = buildAssistantConfig(input);
    expect(config.server).toMatchObject({ url: input.webhookUrl, headers: { "X-Vapi-Secret": "s3cret" } });
    expect(config.server.backoffPlan).toEqual({ type: "exponential", maxRetries: 5, baseDelaySeconds: 1 });
    const functions = config.model.tools.filter((tool) => "function" in tool);
    expect(functions.map((tool) => tool.function.name)).toEqual(["check_order", "submit_order"]);
    for (const tool of functions) {
      expect(tool.server).toMatchObject({ url: input.toolUrl, headers: { "X-Vapi-Secret": "s3cret" } });
    }
  });

  it("lets the agent hang up and caps stuck calls at 3 minutes", () => {
    const config = buildAssistantConfig(input);
    expect(config.model.tools).toContainEqual({ type: "endCall" });
    expect(MAX_CALL_SECONDS).toBe(180);
  });

  it("uses LiveKit turn detection for English only (it does not support Bangla)", () => {
    expect(buildAssistantConfig(input).startSpeakingPlan).toEqual({ smartEndpointingPlan: { provider: "livekit" } });
    expect("startSpeakingPlan" in buildAssistantConfig({ ...input, transcriber: "T1" })).toBe(false);
  });

  it("turns off Vapi's unused success evaluation", () => {
    expect(buildAssistantConfig(input).analysisPlan.successEvaluationPlan).toEqual({ enabled: false });
  });

  it("caps call length and asks for the messages the processor reads", () => {
    const config = buildAssistantConfig(input);
    expect(config.maxDurationSeconds).toBe(MAX_CALL_SECONDS);
    expect(config.serverMessages).toEqual(["status-update", "end-of-call-report", "language-change-detected"]);
    expect(config.analysisPlan.structuredDataPlan.schema.required).toContain("confirmedOrder");
  });

  it("labels the transcriber and picks a Bengali voice for the Bangla setups", () => {
    const english = buildAssistantConfig(input);
    const bangla = buildAssistantConfig({ ...input, transcriber: "T1" });
    expect(english.metadata.transcriberConfig).toBe("en");
    expect(bangla.metadata.transcriberConfig).toBe("T1");
    expect(bangla.transcriber).toEqual({ provider: "deepgram", model: "nova-3", language: "bn" });
    expect(bangla.voice.voiceId).toBe("bn-BD-NabanitaNeural");
  });

  it("keeps the name within Vapi's 40 characters", () => {
    const config = buildAssistantConfig({ ...input, restaurantName: "A very long restaurant name that keeps going" });
    expect(config.name.length).toBeLessThanOrEqual(40);
  });
});

describe("empty extracted orders", () => {
  const event = (structuredData: Record<string, unknown>): NormalizedCall => ({
    eventType: "end-of-call-report",
    providerCallId: "c",
    structuredData,
    structuredDataSource: "analysis",
    raw: {},
  });

  it("count as missing, so no read-back stays NO_READBACK", () => {
    const order = { lines: [{ name: "coke", quantity: 1, modifiers: [] }] };
    const snapshots = buildSnapshots(event({ requestedOrder: order, confirmedOrder: { lines: [] }, confirmedTotal: -1 }), "BDT", { quote: null, ticket: null }, testLogger);
    expect(snapshots.requested?.order).toEqual(order);
    expect(snapshots.confirmed).toBeUndefined();
  });
});

describe("vapiRequest", () => {
  it("sends the private key as a bearer token and parses JSON", async () => {
    const fetchImpl = vi.fn(async () => Response.json({ id: "a1" }));
    await expect(vapiRequest("pk", "POST", "/assistant", { name: "x" }, fetchImpl)).resolves.toEqual({ id: "a1" });
    expect(fetchImpl).toHaveBeenCalledWith("https://api.vapi.ai/assistant", {
      method: "POST",
      headers: { Authorization: "Bearer pk", "Content-Type": "application/json" },
      body: '{"name":"x"}',
    });
  });

  it("throws with the status on an error answer", async () => {
    const fetchImpl = vi.fn(async () => new Response("bad", { status: 400 }));
    await expect(vapiRequest("pk", "GET", "/call", undefined, fetchImpl)).rejects.toBeInstanceOf(VapiApiError);
  });
});

describe("STRUCTURED_DATA_PROMPT", () => {
  it("keeps sizes and options out of item names (live call: \"regular Coke\" was not matched)", async () => {
    const { STRUCTURED_DATA_PROMPT } = await import("../../src/vapi/assistant-prompt.js");
    expect(STRUCTURED_DATA_PROMPT).toContain('is name "fries" with modifiers ["large"]');
    expect(STRUCTURED_DATA_PROMPT).toContain("{{schema}}");
  });
});
