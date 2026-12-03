import { cleanup, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { callSummary, numbered } from "./fixtures";
import { DEMO_ME, mockApi, renderApp } from "./render-app";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const me = () => Response.json(DEMO_ME);

describe("calls list", () => {
  it("shows each call's time, duration, language, findings and ticket", async () => {
    mockApi({
      "GET /api/me": me,
      "GET /api/calls?page=1&limit=20": () =>
        Response.json(numbered([callSummary(), callSummary({ id: "c2", findingCounts: { high: 0, medium: 0, low: 0 }, ticketStatus: null, durationSec: null })])),
    });
    renderApp("/calls");
    const rows = within(await screen.findByRole("table")).getAllByRole("row");
    expect(rows).toHaveLength(3); // header + 2
    expect(within(rows[1]!).getByText("2:05")).toBeTruthy();
    expect(within(rows[1]!).getByText("bn")).toBeTruthy();
    expect(within(rows[1]!).getByText("1 high")).toBeTruthy();
    expect(within(rows[1]!).getByText("new")).toBeTruthy();
    expect(within(rows[1]!).getByRole("link").getAttribute("href")).toBe("/calls/c1");
    expect(within(rows[2]!).getByText("clean")).toBeTruthy();
  });

  it("changes the page size and goes back to page 1", async () => {
    const fetchMock = mockApi({
      "GET /api/me": me,
      "GET /api/calls?page=1&limit=20": () => Response.json(numbered([callSummary()], { total: 30, pageCount: 2 })),
      "GET /api/calls?page=2&limit=20": () => Response.json(numbered([callSummary({ id: "c0", providerCallId: "older" })], { total: 30, page: 2, pageCount: 2 })),
      "GET /api/calls?page=1&limit=50": () => Response.json(numbered([callSummary()], { total: 30, pageCount: 1 })),
    });
    renderApp("/calls");
    await userEvent.click(await screen.findByRole("button", { name: "Next page" }));
    expect(await screen.findByText("21–30 of 30")).toBeTruthy();
    await userEvent.selectOptions(screen.getByLabelText("Rows per page"), "50");
    expect(await screen.findByText("1–30 of 30")).toBeTruthy();
    expect(fetchMock).toHaveBeenCalledWith("/api/calls?page=1&limit=50", expect.anything());
  });

  it("filters to calls with findings", async () => {
    const fetchMock = mockApi({
      "GET /api/me": me,
      "GET /api/calls?page=1&limit=20": () => Response.json(numbered([callSummary()])),
      "GET /api/calls?hasFindings=true&page=1&limit=20": () => Response.json(numbered([])),
    });
    renderApp("/calls");
    await screen.findByRole("table");
    await userEvent.selectOptions(screen.getByLabelText("Findings"), "yes");
    expect(await screen.findByText("No calls found")).toBeTruthy();
    expect(fetchMock).toHaveBeenCalledWith("/api/calls?hasFindings=true&page=1&limit=20", expect.anything());
  });
});
