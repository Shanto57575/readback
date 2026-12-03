import type { CSSProperties } from "react";

// A whole number that counts up when it appears (see .count-up in index.css).
export function CountUp({ value }: { value: number }) {
  return (
    <span className="count-up tabular" style={{ "--count": value } as CSSProperties}>
      <span className="sr-only">{value}</span>
    </span>
  );
}
