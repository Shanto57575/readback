import { useId } from "react";
import { cn } from "@/lib/utils";

// PLACEHOLDER brand mark until the real logo arrives (keep this file's exports when replacing it).
// A ticket slip with three lines, one per version of the order; the last one ends in a check.
// `inverted` is kept for callers; the mark reads on dark backgrounds either way.
export function LogoMark({ className }: { className?: string; inverted?: boolean }) {
  const gradient = useId();
  return (
    <svg viewBox="0 0 32 32" className={cn("size-8 shrink-0", className)} aria-hidden="true">
      <defs>
        <linearGradient id={gradient} x1="0" y1="0" x2="32" y2="32" gradientUnits="userSpaceOnUse">
          <stop stopColor="#10b981" />
          <stop offset="1" stopColor="#06b6d4" />
        </linearGradient>
      </defs>
      <rect width="32" height="32" rx="8" fill={`url(#${gradient})`} />
      <path d="M11.5 11h9M11.5 15h9M11.5 19h4" stroke="#03140f" strokeWidth="2.2" strokeLinecap="round" />
      <path d="m17.5 19.2 1.6 1.6 3-3.3" stroke="#03140f" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </svg>
  );
}

// Mark + wordmark.
export function Logo({ className }: { className?: string; inverted?: boolean }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5 text-foreground", className)}>
      <LogoMark />
      <span className="text-[1.05rem] font-bold tracking-[-0.02em]">Readback</span>
    </span>
  );
}
