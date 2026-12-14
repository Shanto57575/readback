import { afterEach, describe, expect, it, vi } from "vitest";
import { createLogger } from "../../src/logger.js";
import { RETRY_INTERVAL_MS, startRetryLoop, type EventProcessor } from "../../src/processing/event-processor.js";
import { RECONCILE_INTERVAL_MS, startReconcileLoop } from "../../src/processing/reconcile.js";

// server.ts starts both loops at boot. After Render wakes the service, they must run at once
// (not only after the first interval), so work missed while it slept is picked up.
const logger = createLogger("test");

afterEach(() => {
  vi.useRealTimers();
});

describe("loops started at boot", () => {
  it("retries unprocessed webhook events at once, then every 5 minutes", () => {
    vi.useFakeTimers();
    const retryPending = vi.fn(async () => 0);
    const stop = startRetryLoop({ retryPending } as unknown as EventProcessor, logger);
    expect(retryPending).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(RETRY_INTERVAL_MS);
    expect(retryPending).toHaveBeenCalledTimes(2);
    stop();
    vi.advanceTimersByTime(RETRY_INTERVAL_MS);
    expect(retryPending).toHaveBeenCalledTimes(2);
  });

  it("reconciles calls from Vapi at once, then every 15 minutes", () => {
    vi.useFakeTimers();
    const run = vi.fn(async () => 0);
    const stop = startReconcileLoop(run, logger);
    expect(run).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(RECONCILE_INTERVAL_MS);
    expect(run).toHaveBeenCalledTimes(2);
    stop();
  });

  it("keeps running after a failed reconciliation", async () => {
    vi.useFakeTimers();
    const run = vi.fn(() => Promise.reject(new Error("Vapi unreachable")));
    const stop = startReconcileLoop(run, logger);
    await vi.advanceTimersByTimeAsync(RECONCILE_INTERVAL_MS);
    expect(run).toHaveBeenCalledTimes(2);
    stop();
  });
});
