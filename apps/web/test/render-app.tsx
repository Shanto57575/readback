import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { vi } from "vitest";
import { routes } from "../src/routes";

export const DEMO_ME = {
  user: { id: "u1", email: "demo@readback.local", readOnly: false },
  restaurant: { id: "r1", name: "Dhaka Burger House", currency: "BDT", timezone: "Asia/Dhaka" },
};

type Handler = (init: RequestInit | undefined) => Response;

// A fake API: each "METHOD /path" maps to a function returning a Response.
export function mockApi(handlers: Record<string, Handler>) {
  const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
    const key = `${init?.method ?? "GET"} ${url}`;
    // The layout asks whether demo mode is on (tests get "off") and the test call pings the API.
    const handler = handlers[key] ?? defaults[key];
    if (!handler) throw new Error(`Unexpected request: ${key}`);
    return handler(init);
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

const demoOff = () => Response.json({ enabled: false, scenarios: [] });
const defaults: Record<string, Handler> = { "GET /api/demo": demoOff, "GET /api/health": () => Response.json({ ok: true }) };

export const unauthenticated = () =>
  Response.json({ error: { code: "UNAUTHENTICATED", message: "Not logged in" } }, { status: 401 });

// Renders the real routes at `path`, with a fresh query cache per test.
export function renderApp(path: string) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  return router;
}
