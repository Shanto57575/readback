import type { CallDetail } from "@readback/shared";
import { cleanup, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { dhakaMenuResponse } from "./dhaka-menu";
import { callSummary, finding } from "./fixtures";
import { DEMO_ME, mockApi, renderApp } from "./render-app";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const lines = (quantity: number) => [{ name: "beef burger", quantity, modifiers: [] }];

function callDetail(overrides: Partial<CallDetail> = {}): CallDetail {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { openFindings, findingCounts, ticketStatus, ...base } = callSummary();
  return {
    ...base,
    transcriptOriginal: "User: ৩টা বিফ বার্গার দেন।\nAI: Three beef burgers?",
    summaryEn: "Customer ordered three beef burgers.",
    recordingUrl: "https://storage.example.com/call-1.wav",
    snapshots: {
      requested: { items: lines(3), statedTotal: null, source: "analysis" },
      confirmed: { items: lines(3), statedTotal: 84000, source: "analysis" },
      sent: { items: [{ name: "Beef Burger", quantity: 2, modifiers: [] }], statedTotal: null, source: "tool_call" },
    },
    findings: [finding()],
    tickets: [{ id: "t1", callId: "c1", providerCallId: "call-1", items: [], total: 56000, status: "new", createdAt: "2026-11-20T12:01:00.000Z" }],
    ...overrides,
  };
}

const api = (detail: () => Response) =>
  mockApi({
    "GET /api/me": () => Response.json(DEMO_ME),
    "GET /api/calls/c1": detail,
    "GET /api/menu": () => Response.json(dhakaMenuResponse()),
  });

describe("call detail", () => {
  it("shows the facts, the three-way diff, findings with evidence, transcript, summary and recording", async () => {
    api(() => Response.json(callDetail()));
    renderApp("/calls/c1");

    const diff = await screen.findByRole("table", { name: "Order diff" });
    expect(diff.querySelector('[data-status="changed"]')?.textContent).toBe("2 (changed)");
    expect(screen.getByText("2:05")).toBeTruthy();
    expect(screen.getByText("$0.1234")).toBeTruthy();
    expect(screen.getByText("customer-ended-call")).toBeTruthy();

    const findings = screen.getByRole("list", { name: "Call findings" });
    expect(within(findings).getByText("Kitchen got a different order")).toBeTruthy();
    expect(within(findings).getByText("confirmed")).toBeTruthy(); // evidence key
    expect(within(findings).getByRole("button", { name: "Real error" })).toBeTruthy();

    const transcript = screen.getByRole("list", { name: "Transcript" });
    expect(within(transcript).getByText("৩টা বিফ বার্গার দেন।")).toBeTruthy();
    expect(within(transcript).getByText("Customer")).toBeTruthy();
    expect(within(transcript).getByText("Agent")).toBeTruthy();
    expect(screen.getByText("Customer ordered three beef burgers.")).toBeTruthy();
    expect(screen.getByLabelText("Call recording").getAttribute("src")).toBe("https://storage.example.com/call-1.wav");
    expect(screen.getByText("560 BDT", { selector: "li span" })).toBeTruthy();
  });

  it("leaves out the player without a recording and says when there are no findings", async () => {
    api(() => Response.json(callDetail({ recordingUrl: null, findings: [], tickets: [] })));
    renderApp("/calls/c1");
    expect(await screen.findByText("No findings: every check passed.")).toBeTruthy();
    expect(screen.queryByLabelText("Call recording")).toBeNull();
  });

  it("shows not found for a call of another restaurant", async () => {
    api(() => Response.json({ error: { code: "NOT_FOUND", message: "Call not found" } }, { status: 404 }));
    renderApp("/calls/c1");
    expect(await screen.findByText("Call not found")).toBeTruthy();
  });
});
