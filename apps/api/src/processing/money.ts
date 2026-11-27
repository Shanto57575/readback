// Totals spoken by the agent ("560 taka") arrive in major units. Money is stored in minor units.
// Currencies not listed use 2 decimals (BDT, USD, EUR...).
const MINOR_DIGITS: Record<string, number> = { JPY: 0, KWD: 3 };

export function majorToMinor(amount: number, currency: string): number | null {
  if (!Number.isFinite(amount) || amount < 0) return null;
  const digits = MINOR_DIGITS[currency] ?? 2;
  return Math.round(amount * 10 ** digits);
}
