import { dateRangeSchema } from "./pagination.schema.js";

// GET /api/stats?from=&to=: every number covers the calls recorded in the range.
export const statsQuerySchema = dateRangeSchema;

export type StatsResponse = {
  totalCalls: number;
  ordersSubmitted: number; // kitchen tickets created
  highSeverityCallRate: number; // 0..1: calls with at least one high-severity finding
  topCodes: { code: string; count: number }[]; // at most 5, most frequent first
  reviewed: number; // findings marked as a real error or a false positive
  realErrors: number;
  falsePositiveRate: number | null; // false positives / reviewed; null before any review
  valueAtRisk: number; // minor units: order totals of calls with a high-severity finding
  currency: string;
};
