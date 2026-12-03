import type { CallSummary, FindingResponse, NumberedPage, Page } from "@readback/shared";

// Small builders for API responses used by the page tests.

export function finding(overrides: Partial<FindingResponse> = {}): FindingResponse {
  return {
    id: "f1",
    callId: "c1",
    code: "SENT_DIFFERS_FROM_CONFIRMED",
    severity: "high",
    message: "Beef Burger: confirmed 3, sent 2",
    evidence: { name: "Beef Burger", confirmed: 3, sent: 2 },
    reviewStatus: "open",
    reviewedAt: null,
    createdAt: "2026-11-20T12:03:00.000Z",
    call: { id: "c1", providerCallId: "call-1", startedAt: "2026-11-20T12:00:00.000Z", createdAt: "2026-11-20T12:03:00.000Z" },
    ...overrides,
  };
}

export function callSummary(overrides: Partial<CallSummary> = {}): CallSummary {
  return {
    id: "c1",
    providerCallId: "call-1",
    status: "ended",
    endedReason: "customer-ended-call",
    startedAt: "2026-11-20T12:00:00.000Z",
    endedAt: "2026-11-20T12:02:05.000Z",
    durationSec: 125,
    costMicros: 123400,
    detectedLanguage: "bn",
    transcriberConfig: null,
    recordingUrl: null,
    createdAt: "2026-11-20T12:03:00.000Z",
    openFindings: 1,
    findingCounts: { high: 1, medium: 0, low: 0 },
    ticketStatus: "new",
    ...overrides,
  };
}

export function page<T>(items: T[], nextCursor: string | null = null): Page<T> {
  return { items, nextCursor };
}

// A ?page= answer. By default everything fits on one page.
export function numbered<T>(items: T[], extra: Partial<NumberedPage<T>> = {}): NumberedPage<T> {
  return { items, nextCursor: null, total: items.length, page: 1, pageCount: 1, ...extra };
}
