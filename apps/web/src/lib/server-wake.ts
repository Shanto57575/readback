import { useCallback, useEffect, useRef, useState } from "react";

// The API runs on Render's free plan, which sleeps after 15 idle minutes and takes up to a minute
// to wake. Before a test call we ping the liveness check, so a call never starts against a
// sleeping server.

export const PING_TIMEOUT_MS = 3_000; // a ping slower than this means the server is waking up
export const WAKE_LIMIT_MS = 70_000; // stop waiting after this and let the user try anyway
const RETRY_DELAY_MS = 2_000;

// True when the API answered 2xx within `timeoutMs`.
export type Ping = (timeoutMs: number) => Promise<boolean>;

export const pingHealth: Ping = async (timeoutMs) => {
  try {
    const res = await fetch("/api/health", { cache: "no-store", signal: AbortSignal.timeout(timeoutMs) });
    return res.ok;
  } catch {
    return false; // timed out, or no answer at all
  }
};

type WaitOptions = {
  onWaking: () => void; // called once, when the first ping fails or takes over 3 s
  cancelled: () => boolean;
  now?: () => number;
  sleep?: (ms: number) => Promise<void>;
};

const realSleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

// Resolves true once the API answers, false after WAKE_LIMIT_MS (or when cancelled).
export async function waitForServer(ping: Ping, options: WaitOptions): Promise<boolean> {
  const { onWaking, cancelled, now = Date.now, sleep = realSleep } = options;
  const deadline = now() + WAKE_LIMIT_MS;
  if (await ping(PING_TIMEOUT_MS)) return true;
  onWaking();
  while (!cancelled() && now() < deadline) {
    await sleep(RETRY_DELAY_MS);
    if (await ping(PING_TIMEOUT_MS)) return true;
  }
  return false;
}

export type ServerStatus = "checking" | "waking" | "ready" | "unreachable";

// Pings on mount; `wake()` pings again (e.g. right before a call). The call button stays off
// while the status is "checking" or "waking".
export function useServerWake(ping: Ping = pingHealth) {
  const [status, setStatus] = useState<ServerStatus>("checking");
  const mounted = useRef(true);

  // Leaves the status alone until the first ping answers (the status starts as "checking").
  const pingAndWait = useCallback(async () => {
    const awake = await waitForServer(ping, {
      onWaking: () => mounted.current && setStatus("waking"),
      cancelled: () => !mounted.current,
    });
    if (mounted.current) setStatus(awake ? "ready" : "unreachable");
    return awake;
  }, [ping]);

  const wake = useCallback(async () => {
    setStatus("checking");
    return pingAndWait();
  }, [pingAndWait]);

  useEffect(() => {
    mounted.current = true;
    void pingAndWait();
    return () => {
      mounted.current = false;
    };
  }, [pingAndWait]);

  return { status, wake };
}
