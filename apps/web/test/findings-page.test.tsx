import { cleanup, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { finding, numbered } from "./fixtures";
import { DEMO_ME, mockApi, renderApp } from "./render-app";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const me = () => Response.json(DEMO_ME);

describe("findings queue", () => {
  it("shows open findings in plain words with a link to the call", async () => {
    mockApi({
      "GET /api/me": me,
      "GET /api/findings?status=open&page=1&limit=20": () => Response.json(numbered([finding()])),
    });
    renderApp("/findings");
    const list = await screen.findByRole("list", { name: "Open findings" });
    expect(within(list).getByText("Kitchen got a different order")).toBeTruthy();
    expect(within(list).getByText("Beef Burger: confirmed 3, sent 2")).toBeTruthy();
    expect(within(list).getByText("high")).toBeTruthy();
    expect(within(list).getAllByRole("link")[0]!.getAttribute("href")).toBe("/calls/c1");
  });

  it("shows an empty state when nothing is open", async () => {
    mockApi({ "GET /api/me": me, "GET /api/findings?status=open&page=1&limit=20": () => Response.json(numbered([])) });
    renderApp("/findings");
    expect(await screen.findByText("No open findings")).toBeTruthy();
  });

  it("shows an error with Try again", async () => {
    mockApi({ "GET /api/me": me, "GET /api/findings?status=open&page=1&limit=20": () => new Response("", { status: 500 }) });
    renderApp("/findings");
    expect((await screen.findByRole("alert")).textContent).toContain("Something went wrong");
  });

  it("reviews a finding with a button, and the queue refetches", async () => {
    let open = [finding()];
    const fetchMock = mockApi({
      "GET /api/me": me,
      "GET /api/findings?status=open&page=1&limit=20": () => Response.json(numbered(open)),
      "PATCH /api/findings/f1": () => {
        open = [];
        return Response.json({ finding: finding({ reviewStatus: "false_positive" }) });
      },
    });
    renderApp("/findings");
    await userEvent.click(await screen.findByRole("button", { name: "False positive" }));
    expect(await screen.findByText("No open findings")).toBeTruthy();
    expect(fetchMock).toHaveBeenCalledWith("/api/findings/f1", expect.objectContaining({ method: "PATCH", body: '{"reviewStatus":"false_positive"}' }));
  });

  it("reviews with the keyboard: j moves down, e marks a real error", async () => {
    const fetchMock = mockApi({
      "GET /api/me": me,
      "GET /api/findings?status=open&page=1&limit=20": () => Response.json(numbered([finding(), finding({ id: "f2", message: "second" })])),
      "PATCH /api/findings/f2": () => Response.json({ finding: finding({ id: "f2" }) }),
    });
    renderApp("/findings");
    await screen.findByText("second");
    await userEvent.keyboard("j");
    expect(screen.getByText("second").closest("li")?.getAttribute("aria-current")).toBe("true");
    await userEvent.keyboard("e");
    await waitFor(() =>
      expect(fetchMock).toHaveBeenCalledWith("/api/findings/f2", expect.objectContaining({ body: '{"reviewStatus":"confirmed_error"}' })),
    );
  });

  it("filters by severity and problem", async () => {
    const fetchMock = mockApi({
      "GET /api/me": me,
      "GET /api/findings?status=open&page=1&limit=20": () => Response.json(numbered([finding()])),
      "GET /api/findings?status=open&severity=high&page=1&limit=20": () => Response.json(numbered([finding()])),
      "GET /api/findings?status=open&severity=high&code=TICKET_MISSING&page=1&limit=20": () => Response.json(numbered([])),
    });
    renderApp("/findings");
    await screen.findByRole("list", { name: "Open findings" });
    await userEvent.selectOptions(screen.getByLabelText("Severity"), "high");
    await userEvent.selectOptions(screen.getByLabelText("Problem"), "TICKET_MISSING");
    expect(await screen.findByText("No open findings")).toBeTruthy();
    expect(fetchMock).toHaveBeenCalledWith("/api/findings?status=open&severity=high&code=TICKET_MISSING&page=1&limit=20", expect.anything());
  });

  it("pages through findings with numbered pages", async () => {
    const fetchMock = mockApi({
      "GET /api/me": me,
      "GET /api/findings?status=open&page=1&limit=20": () => Response.json(numbered([finding()], { total: 45, pageCount: 3 })),
      "GET /api/findings?status=open&page=2&limit=20": () => Response.json(numbered([finding({ id: "f9", message: "on page two" })], { total: 45, page: 2, pageCount: 3 })),
    });
    renderApp("/findings");
    expect(await screen.findByText("1–20 of 45")).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: "Page 2" }));
    expect(await screen.findByText("on page two")).toBeTruthy();
    expect(screen.getByText("21–40 of 45")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Page 2" }).getAttribute("aria-current")).toBe("page");
    expect(fetchMock).toHaveBeenCalledWith("/api/findings?status=open&page=2&limit=20", expect.anything());
  });
});
