import { z } from "zod";

// Only the Vapi fields we read, checked against docs.vapi.ai on 2026-11-27 (see
// docs/verification-log.md). Objects are loose: Vapi sends many more fields and adds new ones.

const callRef = z.looseObject({ id: z.string().min(1) });

export const envelopeSchema = z.looseObject({
  message: z.looseObject({ type: z.string().min(1), call: callRef }),
});

export const statusUpdateSchema = z.looseObject({
  message: z.looseObject({
    type: z.literal("status-update"),
    call: callRef,
    status: z.string().min(1),
    endedReason: z.string().optional(),
  }),
});

export const languageChangeSchema = z.looseObject({
  message: z.looseObject({
    type: z.literal("language-change-detected"),
    call: callRef,
    language: z.string().min(1),
  }),
});

// artifact.structuredOutputs is keyed by output id; each entry has a name and a result.
const structuredOutputs = z.record(
  z.string(),
  z.looseObject({ name: z.string(), result: z.unknown() }),
);

export const endOfCallReportSchema = z.looseObject({
  message: z.looseObject({
    type: z.literal("end-of-call-report"),
    call: callRef,
    endedReason: z.string().optional(),
    startedAt: z.iso.datetime({ offset: true }).optional(),
    endedAt: z.iso.datetime({ offset: true }).optional(),
    cost: z.number().nonnegative().optional(), // USD, fractional
    artifact: z
      .looseObject({
        transcript: z.string().optional(),
        recordingUrl: z.string().optional(), // deprecated in favour of `recording` (shape unverified)
        structuredOutputs: structuredOutputs.optional(),
      })
      .optional(),
    analysis: z
      .looseObject({
        summary: z.string().optional(),
        structuredData: z.record(z.string(), z.unknown()).optional(),
      })
      .optional(),
  }),
});

// message.toolCallList[]: { id, type: "function", function: { name, arguments } }.
// The docs show `arguments` as an object; a JSON string is accepted too.
export const toolCallsSchema = z.looseObject({
  message: z.looseObject({
    type: z.literal("tool-calls"),
    call: callRef,
    toolCallList: z.array(
      z.looseObject({
        id: z.string().min(1),
        function: z.looseObject({
          name: z.string().min(1),
          arguments: z.union([z.record(z.string(), z.unknown()), z.string()]).optional(),
        }),
      }),
    ),
  }),
});

export type EndOfCallReport = z.infer<typeof endOfCallReportSchema>["message"];
export type ToolCallsMessage = z.infer<typeof toolCallsSchema>["message"];
