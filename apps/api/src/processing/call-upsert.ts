import type { PrismaClient } from "../db.js";
import type { Prisma } from "../generated/prisma/client.js";
import type { NormalizedCall } from "../vapi/types.js";
import { recordSpend } from "./spend.js";

type Tx = Prisma.TransactionClient | PrismaClient;

// Vapi statuses in call order. Events can arrive out of order (the report and the final
// status update in particular), so a status only moves forward.
const STATUS_ORDER = ["scheduled", "queued", "ringing", "in-progress", "forwarding", "ended"];

export function mergeStatus(current: string | undefined, incoming: string | undefined): string {
  if (!incoming) return current ?? "unknown";
  if (!current || current === "unknown") return incoming;
  return STATUS_ORDER.indexOf(incoming) >= STATUS_ORDER.indexOf(current) ? incoming : current;
}

// Creates or updates the call of this restaurant. The key includes restaurantId, so an event
// from restaurant A can never update restaurant B's call, even with the same provider call id.
export async function upsertCall(tx: Tx, restaurantId: string, event: NormalizedCall) {
  const { providerCallId } = event;
  const key = { restaurantId_providerCallId: { restaurantId, providerCallId } };
  const existing = await tx.call.findUnique({ where: key });
  const data = callFields(existing, event);

  const call = existing
    ? await tx.call.update({ where: key, data })
    : await tx.call.create({ data: { ...data, restaurantId, providerCallId } });

  // Only the change in cost is added, so the same report processed twice counts once.
  if (event.costMicros !== undefined) {
    const at = event.endedAt ?? event.startedAt ?? new Date();
    await recordSpend(tx, restaurantId, at, event.costMicros - (existing?.costMicros ?? 0));
  }

  // A ticket created by the tool before the call row existed gets linked now.
  await tx.kitchenTicket.updateMany({
    where: { restaurantId, providerCallId, callId: null },
    data: { callId: call.id },
  });
  return call;
}

type ExistingCall = { status: string; endedReason: string | null; raw: unknown } | null;

// `undefined` leaves a column unchanged. The report is the most complete source; status and
// language events only fill gaps.
function callFields(existing: ExistingCall, event: NormalizedCall) {
  const isReport = event.eventType === "end-of-call-report";
  const fillGap = existing?.raw === null || existing?.raw === undefined;
  return {
    status: mergeStatus(existing?.status, event.status),
    endedReason: isReport || !existing?.endedReason ? event.endedReason : undefined,
    startedAt: event.startedAt,
    endedAt: event.endedAt,
    durationSec: event.durationSec,
    costMicros: event.costMicros,
    transcriptOriginal: event.transcript,
    recordingUrl: event.recordingUrl,
    summaryEn: event.summary,
    detectedLanguage: event.detectedLanguage,
    transcriberConfig: event.transcriberConfig,
    turnLatencies: event.turnLatencies as Prisma.InputJsonValue | undefined,
    raw: isReport || fillGap ? (event.raw as Prisma.InputJsonValue) : undefined,
  };
}
