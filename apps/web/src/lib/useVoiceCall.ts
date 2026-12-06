import { useCallback, useEffect, useRef, useState } from "react";

// A browser voice call to the restaurant's Vapi assistant. The SDK (with its WebRTC library) is
// loaded only when a call starts, so it does not weigh on every page load.

export type CallState = "idle" | "connecting" | "live" | "ended" | "error";

// The part of the Vapi web SDK we use. Tests pass a fake.
export type VoiceClient = {
  on(event: "call-start" | "call-end", listener: () => void): unknown;
  on(event: "volume-level", listener: (volume: number) => void): unknown;
  on(event: "error", listener: (error: unknown) => void): unknown;
  start(assistantId: string): Promise<unknown>;
  stop(): Promise<void>;
  removeAllListeners(): unknown;
};
export type CreateVoiceClient = (publicKey: string) => Promise<VoiceClient>;

type VapiClass = new (publicKey: string) => unknown;

const createVapiClient: CreateVoiceClient = async (publicKey) => {
  const Vapi = vapiClassOf(await import("@vapi-ai/web"));
  return new Vapi(publicKey) as VoiceClient;
};

// The SDK is CommonJS (`exports.default = Vapi`). Depending on how the bundler wraps it, the
// class is at `module.default` or one level deeper at `module.default.default`.
export function vapiClassOf(module: unknown): VapiClass {
  const outer = (module as { default?: unknown }).default;
  const inner = (outer as { default?: unknown } | undefined)?.default;
  const found = typeof outer === "function" ? outer : inner;
  if (typeof found !== "function") throw new Error("Could not load the Vapi web SDK");
  return found as VapiClass;
}

type Config = { publicKey: string; assistantId: string };

export function useVoiceCall({ publicKey, assistantId }: Config, createClient: CreateVoiceClient = createVapiClient) {
  const [state, setState] = useState<CallState>("idle");
  const [volume, setVolume] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const client = useRef<VoiceClient | null>(null);
  // Starting takes two awaits (load the SDK, connect). Leaving the page or pressing "End call"
  // during them must not leave a call running: an open call keeps costing credit.
  const mounted = useRef(false);
  const stopRequested = useRef(false);
  const cancelled = () => !mounted.current || stopRequested.current;

  const start = useCallback(async () => {
    if (!mounted.current) return; // e.g. the budget check finished after the user left
    stopRequested.current = false;
    setState("connecting");
    setError(null);
    try {
      const vapi = client.current ?? (await createClient(publicKey));
      client.current = vapi;
      if (cancelled()) {
        setState("idle");
        return;
      }
      vapi.removeAllListeners();
      vapi.on("call-start", () => setState("live"));
      vapi.on("call-end", () => {
        setState("ended");
        setVolume(0);
      });
      vapi.on("volume-level", setVolume);
      vapi.on("error", (err) => fail(err));
      await vapi.start(assistantId);
      if (cancelled()) await vapi.stop();
    } catch (err) {
      fail(err);
    }

    function fail(err: unknown) {
      setState("error");
      setVolume(0);
      setError(errorText(err));
    }
  }, [assistantId, createClient, publicKey]);

  const stop = useCallback(async () => {
    stopRequested.current = true;
    await client.current?.stop();
  }, []);

  // Leaving the dashboard ends a running call, and stops one that is still starting.
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      void client.current?.stop();
      client.current?.removeAllListeners();
    };
  }, []);

  return { state, volume, error, start, stop };
}

function errorText(err: unknown): string {
  if (err instanceof Error) return err.message;
  if (typeof err === "object" && err !== null) {
    const message = (err as { errorMsg?: unknown; message?: unknown }).errorMsg ?? (err as { message?: unknown }).message;
    if (typeof message === "string") return message;
  }
  return "The call failed. Check the microphone permission and try again.";
}
