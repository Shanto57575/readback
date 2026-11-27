import { cleanup, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { callSummary, page } from "./fixtures";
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
      "GET /api/calls": () =>
        Response.json(page([callSummary(), callSummary({ id: "c2", findingCounts: { high: 0, medium: 0, low: 0 }, ticketStatus: null, durationSec: null })])),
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

  it("loads the next page with the cursor", async () => {
    mockApi({
      "GET /api/me": me,
      "GET /api/calls": () => Response.json(page([callSummary()], "c1")),
      "GET /api/calls?cursor=c1": () => Response.json(page([callSummary({ id: "c0", providerCallId: "older" })])),
    });
    renderApp("/calls");
    await userEvent.click(await screen.findByRole("button", { name: "Load more" }));
    expect(await screen.findAllByRole("link", { name: /2026|Nov|20/ })).toHaveLength(2);
    expect(screen.queryByRole("button", { name: "Load more" })).toBeNull();
  });

  it("filters to calls with findings", async () => {
    const fetchMock = mockApi({
      "GET /api/me": me,
      "GET /api/calls": () => Response.json(page([callSummary()])),
      "GET /api/calls?hasFindings=true": () => Response.json(page([])),
    });
    renderApp("/calls");
    await screen.findByRole("table");
    await userEvent.selectOptions(screen.getByLabelText("Findings"), "yes");
    expect(await screen.findByText("No calls found")).toBeTruthy();
    expect(fetchMock).toHaveBeenCalledWith("/api/calls?hasFindings=true", expect.anything());
  });
});
