// GET /api/voice/budget: today's voice spend against VOICE_DAILY_BUDGET_USD.
// USD millionths, like Call.costMicros: Vapi bills fractions of a cent.
export type VoiceBudgetResponse = {
  spentMicros: number;
  limitMicros: number;
  allowed: boolean; // false once today's spend reached the limit: no new test calls
};
