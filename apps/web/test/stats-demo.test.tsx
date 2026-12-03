import type { StatsResponse } from "@readback/shared";
import { cleanup, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { numbered } from "./fixtures";
import { DEMO_ME, mockApi, renderApp } from "./render-app";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const me = () => Response.json(DEMO_ME);

function stats(overrides: Partial<StatsResponse> = {}): StatsResponse {
  return {
    totalCalls: 4,
    ordersSubmitted: 2,
    highSeverityCallRate: 0.5,
    topCodes: [{ code: "SENT_DIFFERS_FROM_CONFIRMED", count: 3 }],
    reviewed: 4,
    realErrors: 3,
    falsePositiveRate: 0.25,
    valueAtRisk: 84000,
    currency: "BDT",
    ...overrides,
  };
}

const card = (label: string) => screen.getByRole("generic", { name: label });

describe("stats page", () => {
  it("shows every number as a card", async () => {
    mockApi({ "GET /api/me": me, "GET /api/stats": () => Response.json(stats()) });
    renderApp("/stats");
    await screen.findByLabelText("Calls");
    expect(within(card("Calls")).getByText("4")).toBeTruthy();
    expect(within(card("Orders submitted")).getByText("2")).toBeTruthy();
    expect(within(card("Calls with a high-severity finding")).getByText("50%")).toBeTruthy();
    expect(within(card("Value at risk")).getByText("840 BDT")).toBeTruthy();
    expect(within(card("False-positive rate")).getByText("25%")).toBeTruthy();
    expect(within(card("False-positive rate")).getByText("1 of 4 reviewed findings were false positives")).toBeTruthy();
    expect(within(screen.getByRole("list", { name: "Top problems" })).getByText("Kitchen got a different order")).toBeTruthy();
  });

  it("says when nothing was reviewed yet, and refetches for a date range", async () => {
    const fetchMock = mockApi({
      "GET /api/me": me,
      "GET /api/stats": () => Response.json(stats({ reviewed: 0, realErrors: 0, falsePositiveRate: null, topCodes: [] })),
    });
    // Any ranged request answers the same; the test checks the URL it used.
    fetchMock.mockImplementation(async (url: string) =>
      String(url).startsWith("/api/stats") ? Response.json(stats({ totalCalls: 1, falsePositiveRate: null, reviewed: 0 })) : Response.json(DEMO_ME),
    );
    renderApp("/stats");
    expect(await screen.findByText("No findings reviewed yet")).toBeTruthy();
    expect(within(card("False-positive rate")).getByText("–")).toBeTruthy();

    await userEvent.type(screen.getByLabelText("From"), "2026-11-20");
    await waitFor(() => expect(fetchMock.mock.calls.some(([url]) => String(url).startsWith("/api/stats?from="))).toBe(true));
  });
});

describe("demo mode", () => {
  it("is hidden when the API says it is off", async () => {
    mockApi({ "GET /api/me": me, "GET /api/stats": () => Response.json(stats()) });
    renderApp("/stats");
    await screen.findByLabelText("Calls");
    expect(screen.queryByRole("button", { name: "Simulate call" })).toBeNull();
  });

  it("simulates a chosen scenario and links to the new call", async () => {
    const fetchMock = mockApi({
      "GET /api/me": me,
      "GET /api/demo": () => Response.json({ enabled: true, scenarios: [{ id: "quantity-changed", name: "Kitchen got fewer burgers than confirmed" }] }),
      "GET /api/findings?status=open&page=1&limit=20": () => Response.json(numbered([])),
      "POST /api/demo/simulate": () =>
        Response.json(
          { callId: "c9", providerCallId: "demo-quantity-changed-1", scenario: { id: "quantity-changed", name: "Kitchen got fewer burgers than confirmed" } },
          { status: 201 },
        ),
    });
    renderApp("/findings");
    await userEvent.selectOptions(await screen.findByLabelText("Scenario"), "quantity-changed");
    await userEvent.click(screen.getByRole("button", { name: "Simulate call" }));

    const status = await within(screen.getByLabelText("Demo mode")).findByRole("status");
    expect(status.textContent).toContain("Kitchen got fewer burgers than confirmed");
    expect(within(status).getByRole("link", { name: "open call" }).getAttribute("href")).toBe("/calls/c9");
    expect(fetchMock).toHaveBeenCalledWith("/api/demo/simulate", expect.objectContaining({ body: '{"scenario":"quantity-changed"}' }));
  });
});
