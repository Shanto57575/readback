import type { TicketResponse } from "@readback/shared";
import { cleanup, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { dhakaMenuResponse } from "./dhaka-menu";
import { numbered, page } from "./fixtures";
import { DEMO_ME, mockApi, renderApp } from "./render-app";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const me = () => Response.json(DEMO_ME);

function ticket(overrides: Partial<TicketResponse> = {}): TicketResponse {
  return {
    id: "019a1b2c-3d4e-7f00-8abc-def012345678",
    callId: "c1",
    providerCallId: "call-1",
    items: [{ menuItemId: "coke", name: "Coke", quantity: 2, modifierIds: ["l"], modifierNames: ["Large"], unitPrice: 6000, lineTotal: 12000, matchConfidence: 1 }],
    total: 12000,
    status: "new",
    createdAt: "2026-11-20T12:01:00.000Z",
    ...overrides,
  };
}

describe("kitchen board", () => {
  it("puts tickets in their status column and moves one forward", async () => {
    let status: TicketResponse["status"] = "new";
    const fetchMock = mockApi({
      "GET /api/me": me,
      "GET /api/tickets?limit=100": () => Response.json(page([ticket({ status }), ticket({ id: "t-done", status: "done", total: 5000 })])),
      "GET /api/tickets?status=done&page=1&limit=6": () => Response.json(numbered([ticket({ id: "t-done", status: "done", total: 5000 })])),
      "PATCH /api/tickets/019a1b2c-3d4e-7f00-8abc-def012345678": () => {
        status = "preparing";
        return Response.json({ ticket: ticket({ status }) });
      },
    });
    renderApp("/tickets");
    const newColumn = await screen.findByRole("region", { name: "New" });
    expect(within(newColumn).getByText("#345678")).toBeTruthy();
    expect(within(newColumn).getByText("120 BDT")).toBeTruthy();
    expect(within(newColumn).getByText(/2 × Coke/)).toBeTruthy();
    expect(within(screen.getByRole("region", { name: "Done" })).queryByRole("button")).toBeNull();

    await userEvent.click(within(newColumn).getByRole("button", { name: "Start preparing" }));
    await waitFor(() => expect(within(screen.getByRole("region", { name: "Preparing" })).getByText("#345678")).toBeTruthy());
    expect(fetchMock).toHaveBeenCalledWith(expect.stringContaining("/api/tickets/"), expect.objectContaining({ body: '{"status":"preparing"}' }));
  });

  it("shows an empty state", async () => {
    mockApi({
      "GET /api/me": me,
      "GET /api/tickets?limit=100": () => Response.json(page([])),
      "GET /api/tickets?status=done&page=1&limit=6": () => Response.json(numbered([])),
    });
    renderApp("/tickets");
    expect(await screen.findByText("No tickets yet")).toBeTruthy();
  });
});

describe("menu page", () => {
  const menuApi = (extra: Record<string, (init?: RequestInit) => Response> = {}) =>
    mockApi({ "GET /api/me": me, "GET /api/menu": () => Response.json(dhakaMenuResponse()), ...extra });

  it("lists items by category and tests a phrase in the browser", async () => {
    const fetchMock = menuApi();
    renderApp("/menu");
    expect(await screen.findByRole("heading", { name: "Burgers" })).toBeTruthy();
    expect(screen.getByRole("article", { name: "Veggie Burger" })).toBeTruthy();

    const result = screen.getByLabelText("Match result");
    expect(within(result).getByText("Chicken Burger")).toBeTruthy();
    expect(within(result).getByText("2")).toBeTruthy();
    expect(within(result).getByText("accepted (≥ 0.85)")).toBeTruthy();

    await userEvent.clear(screen.getByLabelText("Phrase"));
    await userEvent.type(screen.getByLabelText("Phrase"), "pizza");
    expect(within(screen.getByLabelText("Match result")).getByText("No match (UNKNOWN_ITEM)")).toBeTruthy();
    expect(fetchMock.mock.calls.every(([url]) => !String(url).includes("match"))).toBe(true);
  });

  it("toggles availability and adds an alias", async () => {
    const fetchMock = menuApi({
      "PATCH /api/menu/items/veggie-burger/availability": () => Response.json({ item: {} }),
      "POST /api/menu/items/coke/aliases": () => Response.json({ alias: { id: "a", alias: "কোকাকোলা" } }, { status: 201 }),
    });
    renderApp("/menu");
    const veggie = await screen.findByRole("article", { name: "Veggie Burger" });
    await userEvent.click(within(veggie).getByRole("button", { name: "Unavailable" }));
    expect(fetchMock).toHaveBeenCalledWith("/api/menu/items/veggie-burger/availability", expect.objectContaining({ body: '{"available":true}' }));

    const coke = screen.getByRole("article", { name: "Coke" });
    await userEvent.type(within(coke).getByLabelText("New alias for Coke"), "কোকাকোলা");
    await userEvent.click(within(within(coke).getByLabelText("Aliases of Coke")).getByRole("button", { name: "Add" }));
    await waitFor(() =>
      expect(fetchMock).toHaveBeenCalledWith("/api/menu/items/coke/aliases", expect.objectContaining({ body: '{"alias":"কোকাকোলা"}' })),
    );
  });

  it("adds and removes a modifier alias by sending the whole list", async () => {
    const fetchMock = menuApi({ "PATCH /api/menu/modifiers/coke/size/large": () => Response.json({ modifier: {} }) });
    renderApp("/menu");
    const coke = await screen.findByRole("article", { name: "Coke" });
    const large = within(coke).getByLabelText("Aliases of Large");
    expect(within(large).getByText("বড়")).toBeTruthy();

    await userEvent.type(within(large).getByLabelText("New alias for Large"), "jumbo");
    await userEvent.click(within(large).getByRole("button", { name: "Add" }));
    await waitFor(() =>
      expect(fetchMock).toHaveBeenCalledWith(
        "/api/menu/modifiers/coke/size/large",
        expect.objectContaining({ method: "PATCH", body: '{"aliases":["লার্জ","boro","বড়","jumbo"]}' }),
      ),
    );

    await userEvent.click(within(large).getByRole("button", { name: "Remove alias boro from Large" }));
    await waitFor(() =>
      expect(fetchMock).toHaveBeenCalledWith(
        "/api/menu/modifiers/coke/size/large",
        expect.objectContaining({ body: '{"aliases":["লার্জ","বড়"]}' }),
      ),
    );
  });

  it("imports a JSON file and reports a bad one", async () => {
    const fetchMock = menuApi({ "POST /api/menu/import": () => Response.json(dhakaMenuResponse()) });
    renderApp("/menu");
    await screen.findByRole("heading", { name: "Burgers" });

    const good = new File([JSON.stringify({ items: [{ name: "Tea", category: "Drinks", basePrice: 1000 }] })], "menu.json", { type: "application/json" });
    await userEvent.upload(screen.getByLabelText("Menu file"), good);
    expect(await screen.findByText("Imported menu.json.")).toBeTruthy();
    expect(fetchMock).toHaveBeenCalledWith("/api/menu/import", expect.objectContaining({ method: "POST" }));

    await userEvent.upload(screen.getByLabelText("Menu file"), new File(["{oops"], "bad.json", { type: "application/json" }));
    expect((await screen.findByRole("alert")).textContent).toBe("bad.json is not valid JSON.");
  });

  it("locks editing for the read-only demo login but keeps the phrase tester", async () => {
    const readOnlyMe = () => Response.json({ ...DEMO_ME, user: { ...DEMO_ME.user, readOnly: true } });
    mockApi({ "GET /api/me": readOnlyMe, "GET /api/menu": () => Response.json(dhakaMenuResponse()) });
    renderApp("/menu");
    const veggie = await screen.findByRole("article", { name: "Veggie Burger" });

    expect(screen.getByRole("note").textContent).toContain("read-only");
    expect(screen.queryByLabelText("Menu file")).toBeNull();
    expect((within(veggie).getByRole("button", { name: "Unavailable" }) as HTMLButtonElement).matches(":disabled")).toBe(true);
    expect((screen.getByLabelText("Phrase") as HTMLInputElement).matches(":disabled")).toBe(false);
  });
});
