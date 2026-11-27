// Display helpers. Money arrives as integers in minor units and is only turned into text here.

const MINOR_DIGITS: Record<string, number> = { JPY: 0, KWD: 3 };

// 56000 BDT -> "560 BDT"; 56050 -> "560.50 BDT".
export function formatMoney(minor: number, currency: string): string {
  const digits = MINOR_DIGITS[currency] ?? 2;
  const major = minor / 10 ** digits;
  const text = Number.isInteger(major) ? String(major) : major.toFixed(digits);
  return `${text} ${currency}`;
}

// Vapi cost in USD millionths: 123400 -> "$0.1234".
export function formatUsdMicros(micros: number | null): string {
  if (micros === null) return "–";
  return `$${(micros / 1_000_000).toFixed(4)}`;
}

// 125 -> "2:05".
export function formatDuration(seconds: number | null): string {
  if (seconds === null) return "–";
  const minutes = Math.floor(seconds / 60);
  return `${minutes}:${String(seconds % 60).padStart(2, "0")}`;
}

export function formatDateTime(iso: string | null): string {
  if (!iso) return "–";
  return new Date(iso).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
}

export function formatPercent(fraction: number | null): string {
  return fraction === null ? "–" : `${Math.round(fraction * 1000) / 10}%`;
}

// A <input type="date"> value ("2026-11-20") as an ISO datetime at the start or end of that day
// in the browser's time zone.
export function dateInputToIso(value: string, edge: "start" | "end"): string | undefined {
  if (!value) return undefined;
  const time = edge === "start" ? "T00:00:00" : "T23:59:59.999";
  return new Date(`${value}${time}`).toISOString();
}
