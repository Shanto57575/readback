// Totals spoken by the agent ("560 taka") arrive in major units. Money is stored in minor units.
// Currencies not listed use 2 decimals (BDT, USD, EUR...).
const MINOR_DIGITS: Record<string, number> = { JPY: 0, KWD: 3 };

export function majorToMinor(amount: number, currency: string): number | null {
  if (!Number.isFinite(amount) || amount < 0) return null;
  const digits = MINOR_DIGITS[currency] ?? 2;
  return Math.round(amount * 10 ** digits);
}

// The other way, as text for a prompt: 28000 BDT -> "280", 1250 USD -> "12.50".
export function minorToMajorText(amount: number, currency: string): string {
  const digits = MINOR_DIGITS[currency] ?? 2;
  const scale = 10 ** digits;
  const sign = amount < 0 ? "-" : "";
  const whole = Math.floor(Math.abs(amount) / scale);
  const fraction = Math.abs(amount) % scale;
  return fraction === 0 ? `${sign}${whole}` : `${sign}${whole}.${String(fraction).padStart(digits, "0")}`;
}
