import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { TestCall } from "@/components/TestCall";
import type { Ping } from "@/lib/server-wake";
import type { VoiceClient } from "@/lib/useVoiceCall";
import { mockApi } from "./render-app";

afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

const budget = (spentMicros: number) => () =>
  Response.json({ spentMicros, limitMicros: 1_000_000, allowed: spentMicros < 1_000_000 });

// A stand-in for the Vapi SDK that lets the test fire its events.
function fakeClient() {
  const listeners = new Map<string, (arg?: unknown) => void>();
  const client = {
    on: vi.fn((event: string, listener: (arg?: unknown) => void) => listeners.set(event, listener)),
    start: vi.fn(async () => null),
    stop: vi.fn(async () => listeners.get("call-end")?.()),
    removeAllListeners: vi.fn(() => listeners.clear()),
  };
  const emit = (event: string, arg?: unknown) => act(() => listeners.get(event)?.(arg));
  return { client: client as unknown as VoiceClient, raw: client, emit };
}

function renderTestCall(createClient = vi.fn(async () => fakeClient().client), ping?: Ping) {
  const queryClient = new QueryClient();
  render(
    <QueryClientProvider client={queryClient}>
      <TestCall createClient={createClient} ping={ping} />
    </QueryClientProvider>,
  );
  return createClient;
}

// The button is off until the API's liveness check answers.
async function callButton(): Promise<HTMLButtonElement> {
  const button = screen.getByRole<HTMLButtonElement>("button", { name: "Place a test order" });
  await waitFor(() => expect(button.disabled).toBe(false));
  return button;
}

function withKeys(spentMicros = 120_000) {
  vi.stubEnv("VITE_VAPI_PUBLIC_KEY", "public-key");
  vi.stubEnv("VITE_VAPI_ASSISTANT_ID", "assistant-1");
  return mockApi({ "GET /api/voice/budget": budget(spentMicros) });
}

describe("live test call", () => {
  it("is hidden until the Vapi keys are set", () => {
    vi.stubEnv("VITE_VAPI_PUBLIC_KEY", "");
    vi.stubEnv("VITE_VAPI_ASSISTANT_ID", "");
    renderTestCall();
    expect(screen.queryByRole("button", { name: "Place a test order" })).toBeNull();
  });

  it("starts the assistant, shows the call state and volume, and ends the call", async () => {
    withKeys();
    const fake = fakeClient();
    const createClient = renderTestCall(vi.fn(async () => fake.client));

    await userEvent.click(await callButton());
    expect(createClient).toHaveBeenCalledWith("public-key");
    expect(fake.raw.start).toHaveBeenCalledWith("assistant-1");
    expect(screen.getByRole("status").textContent).toBe("Connecting…");
    expect(screen.getByText("Spent today: $0.12 of $1.00")).toBeTruthy();

    fake.emit("call-start");
    fake.emit("volume-level", 0.42);
    expect(screen.getByRole("meter", { name: "Agent volume" }).getAttribute("aria-valuenow")).toBe("42");

    await userEvent.click(screen.getByRole("button", { name: "End call" }));
    expect(fake.raw.stop).toHaveBeenCalled();
    expect(screen.getByRole("status").textContent).toMatch(/Call ended/);
    expect(screen.getByRole("button", { name: "Place a test order" })).toBeTruthy();
  });

  it("does not start a call once today's budget is used up", async () => {
    const fetchMock = withKeys(1_000_000);
    const fake = fakeClient();
    const createClient = renderTestCall(vi.fn(async () => fake.client));

    await userEvent.click(await callButton());
    expect((await screen.findByRole("alert")).textContent).toContain("voice budget ($1.00) is used up");
    expect(fetchMock).toHaveBeenCalledWith("/api/voice/budget", expect.anything());
    expect(createClient).not.toHaveBeenCalled();
    expect((screen.getByRole("button", { name: "Place a test order" }) as HTMLButtonElement).disabled).toBe(true);
  });

  it("shows why a call could not start", async () => {
    withKeys();
    const fake = fakeClient();
    fake.raw.start.mockRejectedValueOnce(new Error("Permission denied"));
    renderTestCall(vi.fn(async () => fake.client));

    await userEvent.click(await callButton());
    expect((await screen.findByRole("alert")).textContent).toBe("Permission denied");
  });

  it("reports SDK errors that are not Error objects", async () => {
    withKeys();
    const fake = fakeClient();
    renderTestCall(vi.fn(async () => fake.client));
    await userEvent.click(await callButton());
    fake.emit("error", { errorMsg: "Meeting has ended" });
    expect(screen.getByRole("alert").textContent).toBe("Meeting has ended");
  });
});

describe("a sleeping server", () => {
  it("pings /api/health before the first call", async () => {
    const fetchMock = withKeys();
    renderTestCall();
    await callButton();
    expect(fetchMock).toHaveBeenCalledWith("/api/health", expect.objectContaining({ cache: "no-store" }));
  });

  it("shows 'Waking server…' and keeps the button off until the API answers", async () => {
    withKeys();
    const answers = [false, true];
    const ping = vi.fn(async () => answers.shift() ?? true);
    renderTestCall(undefined, ping);

    expect((await screen.findByRole("status")).textContent).toMatch(/^Waking server…/);
    expect(screen.getByRole<HTMLButtonElement>("button", { name: "Place a test order" }).disabled).toBe(true);
    await waitFor(() => expect(screen.getByRole("status").textContent).toMatch(/^Talk to the agent/), { timeout: 4000 });
    expect((await callButton()).disabled).toBe(false);
    expect(ping).toHaveBeenCalledTimes(2);
  });
});

describe("a call that is still starting", () => {
  // createClient that waits until the test lets the SDK "finish loading".
  function slowSdk(fake: ReturnType<typeof fakeClient>) {
    let finishLoading: () => void = () => {};
    const loaded = new Promise<void>((resolve) => (finishLoading = resolve));
    const createClient = vi.fn(async () => {
      await loaded;
      return fake.client;
    });
    return { createClient, finishLoading: () => act(async () => finishLoading()) };
  }

  function renderBox(createClient: ReturnType<typeof slowSdk>["createClient"]) {
    return render(
      <QueryClientProvider client={new QueryClient()}>
        <TestCall createClient={createClient} />
      </QueryClientProvider>,
    );
  }

  it("never starts if the user leaves while the SDK loads", async () => {
    withKeys();
    const fake = fakeClient();
    const sdk = slowSdk(fake);
    const { unmount } = renderBox(sdk.createClient);

    await userEvent.click(await callButton());
    expect(sdk.createClient).toHaveBeenCalled();
    unmount();
    await sdk.finishLoading();
    expect(fake.raw.start).not.toHaveBeenCalled();
  });

  it("can be cancelled with End call while connecting", async () => {
    withKeys();
    const fake = fakeClient();
    const sdk = slowSdk(fake);
    renderBox(sdk.createClient);

    await userEvent.click(await callButton());
    await userEvent.click(screen.getByRole("button", { name: "End call" }));
    await sdk.finishLoading();
    expect(fake.raw.start).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Place a test order" })).toBeTruthy();
  });

  it("hangs up if the user left while it was connecting", async () => {
    withKeys();
    const fake = fakeClient();
    let connected: () => void = () => {};
    fake.raw.start.mockImplementationOnce(() => new Promise((resolve) => (connected = () => resolve(null))));
    const { unmount } = renderBox(vi.fn(async () => fake.client));

    await userEvent.click(await callButton());
    expect(fake.raw.start).toHaveBeenCalled();
    unmount();
    fake.raw.stop.mockClear();
    await act(async () => connected());
    expect(fake.raw.stop).toHaveBeenCalled();
  });
});

describe("vapiClassOf", () => {
  class Fake {}
  it("finds the SDK class however the bundler wrapped the CommonJS module", async () => {
    const { vapiClassOf } = await import("@/lib/useVoiceCall");
    expect(vapiClassOf({ default: Fake })).toBe(Fake);
    expect(vapiClassOf({ default: { default: Fake, __esModule: true } })).toBe(Fake);
    expect(() => vapiClassOf({ default: {} })).toThrow("Could not load the Vapi web SDK");
  });

  it("finds the class in the real installed SDK", async () => {
    const { vapiClassOf } = await import("@/lib/useVoiceCall");
    expect(typeof vapiClassOf(await import("@vapi-ai/web"))).toBe("function");
  });
});
