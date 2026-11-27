import { z } from "zod";
import { dateRangeSchema, pageQuerySchema } from "./pagination.schema.js";

export const reviewStatusSchema = z.enum(["open", "confirmed_error", "false_positive"]);
export const severitySchema = z.enum(["high", "medium", "low"]);

// The date range filters by when the call was recorded (Call.createdAt).
export const findingsQuerySchema = pageQuerySchema
  .extend({
    status: reviewStatusSchema.optional(),
    severity: severitySchema.optional(),
    code: z.string().regex(/^[A-Z_]{1,60}$/, "must be a finding code").optional(),
  })
  .and(dateRangeSchema);

// PATCH /api/findings/:id. A reviewer marks a finding as a real error or a false positive;
// that is how the verifier's false-positive rate is measured.
export const reviewFindingSchema = z.object({ reviewStatus: reviewStatusSchema });

export type ReviewStatus = z.infer<typeof reviewStatusSchema>;

export type FindingResponse = {
  id: string;
  callId: string;
  code: string;
  severity: "high" | "medium" | "low";
  message: string;
  evidence: Record<string, unknown>;
  reviewStatus: ReviewStatus;
  reviewedAt: string | null;
  createdAt: string;
  call: { id: string; providerCallId: string; startedAt: string | null; createdAt: string };
};
