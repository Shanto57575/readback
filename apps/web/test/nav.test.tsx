import { cleanup, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DEMO_ME, mockApi, renderApp, unauthenticated } from "./render-app";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("navigation", () => {
  it("links to every section, with findings as home", async () => {
    mockApi({ "GET /api/me": () => Response.json(DEMO_ME) });
    const router = renderApp("/findings");
    const nav = await screen.findByRole("navigation", { name: "Main" });
    const links = [...nav.querySelectorAll("a")].map((a) => [a.textContent, a.getAttribute("href")]);
    expect(links).toEqual([
      ["Findings", "/findings"],
      ["Calls", "/calls"],
      ["Kitchen", "/tickets"],
      ["Menu", "/menu"],
      ["Stats", "/stats"],
    ]);

    await userEvent.click(screen.getByRole("link", { name: "Stats" }));
    await waitFor(() => expect(router.state.location.pathname).toBe("/stats"));
    expect(await screen.findByRole("heading", { name: "Stats" })).toBeTruthy();
  });

  it("sends unknown URLs to the public page", async () => {
    mockApi({ "GET /api/me": () => Response.json(DEMO_ME) });
    const router = renderApp("/nope");
    await waitFor(() => expect(router.state.location.pathname).toBe("/"));
    expect(await screen.findByRole("heading", { name: "Every order, checked." })).toBeTruthy();
  });
});

describe("public page", () => {
  it("offers the demo to a logged-out visitor", async () => {
    mockApi({ "GET /api/me": unauthenticated });
    renderApp("/");
    expect(await screen.findByRole("heading", { name: "Every order, checked." })).toBeTruthy();
    const demoLinks = screen.getAllByRole("link", { name: "Try the live demo" });
    expect(demoLinks.length).toBeGreaterThan(0);
    expect(demoLinks.every((link) => link.getAttribute("href") === "/login")).toBe(true);
    expect(screen.queryByRole("link", { name: "Open dashboard" })).toBeNull();
  });

  it("links a logged-in visitor to the dashboard", async () => {
    mockApi({ "GET /api/me": () => Response.json(DEMO_ME) });
    renderApp("/");
    expect((await screen.findByRole("link", { name: "Open dashboard" })).getAttribute("href")).toBe("/findings");
  });

  it("opens the phone menu and closes it on Escape or a link tap", async () => {
    mockApi({ "GET /api/me": unauthenticated });
    renderApp("/");
    const toggle = await screen.findByRole("button", { name: "Open menu" });
    expect(toggle.getAttribute("aria-expanded")).toBe("false");

    await userEvent.click(toggle);
    const menu = screen.getByRole("navigation", { name: "Page (mobile)" });
    expect([...menu.querySelectorAll("a")].map((a) => a.getAttribute("href"))).toEqual([
      "#how-it-works",
      "#checks",
      "#beyond-english",
    ]);
    expect(document.body.style.overflow).toBe("hidden");

    await userEvent.keyboard("{Escape}");
    expect(screen.getByRole("button", { name: "Open menu" }).getAttribute("aria-expanded")).toBe("false");
    expect(document.body.style.overflow).toBe("");

    await userEvent.click(screen.getByRole("button", { name: "Open menu" }));
    const reopened = screen.getByRole("navigation", { name: "Page (mobile)" });
    await userEvent.click(within(reopened).getByRole("link", { name: "What it checks" }));
    expect(screen.getByRole("button", { name: "Open menu" }).getAttribute("aria-expanded")).toBe("false");
  });
});
