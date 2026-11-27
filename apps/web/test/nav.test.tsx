import { cleanup, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DEMO_ME, mockApi, renderApp } from "./render-app";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("navigation", () => {
  it("links to every section, with findings as home", async () => {
    mockApi({ "GET /api/me": () => Response.json(DEMO_ME) });
    const router = renderApp("/");
    const nav = await screen.findByRole("navigation", { name: "Main" });
    const links = [...nav.querySelectorAll("a")].map((a) => [a.textContent, a.getAttribute("href")]);
    expect(links).toEqual([
      ["Findings", "/"],
      ["Calls", "/calls"],
      ["Kitchen", "/tickets"],
      ["Menu", "/menu"],
      ["Stats", "/stats"],
    ]);

    await userEvent.click(screen.getByRole("link", { name: "Stats" }));
    await waitFor(() => expect(router.state.location.pathname).toBe("/stats"));
    expect(await screen.findByRole("heading", { name: "Stats" })).toBeTruthy();
  });

  it("sends unknown URLs home", async () => {
    mockApi({ "GET /api/me": () => Response.json(DEMO_ME) });
    const router = renderApp("/nope");
    await waitFor(() => expect(router.state.location.pathname).toBe("/"));
    expect(await screen.findByRole("heading", { name: "Findings" })).toBeTruthy();
  });
});
