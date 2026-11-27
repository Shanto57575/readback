import type { Logger } from "pino";
import type { PrismaClient } from "../db.js";
import { processEvent } from "./processEvent.js";

export const MAX_ATTEMPTS = 5;
export const RETRY_INTERVAL_MS = 5 * 60 * 1000;

export type EventProcessor = {
  // Queues an event; returns at once. Events run one at a time, so two events of the same call
  // never race each other.
  enqueue(eventId: string): void;
  // Resolves when everything queued so far is done (used by tests and shutdown).
  whenIdle(): Promise<void>;
  // Queues stored events that are not processed yet and have attempts left.
  retryPending(): Promise<number>;
};

export function createEventProcessor(prisma: PrismaClient, logger: Logger): EventProcessor {
  let queue: Promise<void> = Promise.resolve();

  const enqueue = (eventId: string) => {
    queue = queue
      .then(() => processEvent(prisma, logger, eventId))
      .catch((err: unknown) => logger.error({ err, eventId }, "event processor crashed"));
  };

  return {
    enqueue,
    whenIdle: () => queue,
    async retryPending() {
      const pending = await prisma.webhookEvent.findMany({
        where: { processedAt: null, attempts: { lt: MAX_ATTEMPTS } },
        orderBy: { receivedAt: "asc" },
        select: { id: true },
        take: 100,
      });
      for (const { id } of pending) enqueue(id);
      return pending.length;
    },
  };
}

// On startup and every 5 minutes. Returns a function that stops the loop.
export function startRetryLoop(processor: EventProcessor, logger: Logger, intervalMs = RETRY_INTERVAL_MS) {
  const run = () => {
    processor.retryPending().catch((err: unknown) => logger.error({ err }, "retry loop failed"));
  };
  run();
  const timer = setInterval(run, intervalMs);
  timer.unref(); // never keeps the process alive on its own
  return () => clearInterval(timer);
}
