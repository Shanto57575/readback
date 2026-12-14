import { describe, expect, it, vi } from "vitest";
import { PING_TIMEOUT_MS, WAKE_LIMIT_MS, waitForServer, type Ping } from "@/lib/server-wake";

// A fake clock: each failed ping takes the full 3 s timeout, each sleep moves time forward.
function fakeClock() {
  let time = 0;
  return {
    now: () => time,
    sleep: async (ms: number) => {
      time += ms;
    },
    pingThatAnswersAfter(answerAt: number): Ping {
      return vi.fn(async (timeoutMs: number) => {
        if (time >= answerAt) return true;
        time += timeoutMs;
        return false;
      });
    },
  };
}

describe("waitForServer", () => {
  it("returns at once when the first ping answers, without saying it is waking", async () => {
    const clock = fakeClock();
    const onWaking = vi.fn();
    const ping = clock.pingThatAnswersAfter(0);
    await expect(waitForServer(ping, { onWaking, cancelled: () => false, ...clock })).resolves.toBe(true);
    expect(onWaking).not.toHaveBeenCalled();
    expect(ping).toHaveBeenCalledWith(PING_TIMEOUT_MS);
  });

  it("says it is waking once, then keeps pinging until the server answers", async () => {
    const clock = fakeClock();
    const onWaking = vi.fn();
    const ping = clock.pingThatAnswersAfter(40_000);
    await expect(waitForServer(ping, { onWaking, cancelled: () => false, ...clock })).resolves.toBe(true);
    expect(onWaking).toHaveBeenCalledTimes(1);
    expect(clock.now()).toBeGreaterThanOrEqual(40_000);
  });

  it("gives up after 70 s", async () => {
    const clock = fakeClock();
    const ping = clock.pingThatAnswersAfter(Infinity);
    await expect(waitForServer(ping, { onWaking: () => {}, cancelled: () => false, ...clock })).resolves.toBe(false);
    expect(clock.now()).toBeGreaterThanOrEqual(WAKE_LIMIT_MS);
    expect(clock.now()).toBeLessThan(WAKE_LIMIT_MS + 10_000);
  });

  it("stops when cancelled (the user left the page)", async () => {
    const clock = fakeClock();
    const ping = clock.pingThatAnswersAfter(Infinity);
    await expect(waitForServer(ping, { onWaking: () => {}, cancelled: () => true, ...clock })).resolves.toBe(false);
    expect(ping).toHaveBeenCalledTimes(1);
  });
});
